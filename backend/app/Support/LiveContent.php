<?php

namespace App\Support;

use App\Http\Controllers\Api\SyncController;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * What the admin publishes over the site's own lessons: hidden lessons and units, their order, and lesson versions that are
 * not the site's. It is written as one small file for each subject, content-live/<subject>/current.js, which live-merge.js
 * applies on top of content.js. Without that file the site shows its own lessons, so deleting content-live undoes everything.
 *
 * The database and the file change together: if the file cannot be written, nothing is saved.
 */
class LiveContent
{
    /** Subjects whose pages load the published file (tests/live-subjects.cjs checks every one of them). */
    public const READY = [
        'g1-arabic', 'g1-english', 'g1-life', 'g1-math', 'g2-arabic', 'g2-english', 'g2-life', 'g2-math',
        'g3-arabic', 'g3-english', 'g3-math', 'g3-science', 'g4-arabic', 'g4-english', 'g4-math', 'g4-science',
        'g5-arabic', 'g5-english', 'g5-math', 'g5-science', 'g6-arabic', 'g6-english', 'g6-math', 'g6-science',
        'g7-arabic', 'g7-english', 'g7-math', 'g7-science', 'g8-arabic', 'g8-english', 'g8-math', 'g8-science',
    ];

    /** The general exercises that end each unit of grades 6 and 8 math (shape CURR): not counted, and shown while the unit is. */
    private const REVIEW = 'تمارين عامة';

    public const DIR = 'content-live';

    /** Hidden lessons and changed titles of every subject, for the home page. */
    public const INDEX = 'content-live/index-current.js';

    private const MEMO = 'live-content.off';

    public static function path(string $key): string
    {
        return self::DIR.'/'.$key.'/current.js';
    }

    // ———— What is there now ————

    public static function active(string $key): ?object
    {
        return DB::table('content_releases')->where('subject_key', $key)->where('active', true)->first();
    }

    /**
     * Units and their lessons in the order children see, hidden ones included. Lessons that are not lessons of their own
     * (merged into another one, or general exercises) are under «free»: they are not counted and leave only with their unit.
     * What the admin added (MadeLessons.php) comes after the site's own, in the same unit and the same part, as in live-merge.js.
     *
     * @param  bool  $all  with the added lessons that children do not see yet
     * @param  bool  $arranged  false: before the order the admin chose
     */
    public static function tree(string $key, bool $all = false, bool $arranged = true): array
    {
        $subject = DB::table('content_subjects')->where('key', $key)->first(['arrange', 'shape']);
        $arrange = $arranged ? self::json($subject->arrange ?? null) : [];
        $merged = self::merged($key);
        $part = null;
        $lessons = DB::table('content_lessons')->where('subject_key', $key)->whereNull('removed_at')->when(! $all, fn ($q) => $q->whereNotNull('live_version_id'))->orderBy('made')->orderBy('sort')
            ->get(['key', 'local_id', 'unit_id', 'title', 'book_page', 'hidden', 'kind', 'made', 'site_version_id', 'live_version_id', 'draft_version_id'])->groupBy('unit_id');
        $units = [];
        foreach (DB::table('content_units')->where('subject_key', $key)->whereNull('removed_at')->orderBy('made')->orderBy('sort')->get(['id', 'local_id', 'title', 'part', 'hidden', 'made']) as $u) {
            if ($u->made && ! isset($lessons[$u->id])) {
                continue;
            }
            $rows = $free = [];
            // Grade 3 writes the name of the part on its first unit only.
            $part = ($subject->shape ?? '') === 'G3' && ! $u->made ? ($u->part ?: $part) : $u->part;
            foreach ($lessons[$u->id] ?? [] as $l) {
                if (isset($merged[$l->local_id]) || (($subject->shape ?? '') === 'CURR' && str_contains($l->title, self::REVIEW))) {
                    $free[] = (string) $l->local_id;

                    continue;
                }
                $version = (int) $l->live_version_id === (int) $l->site_version_id ? null : (int) ($l->live_version_id ?? $l->draft_version_id);
                $rows[$l->local_id] = ['made' => (bool) $l->made, 'id' => $l->local_id, 'title' => ($version ? self::title($version) : null) ?? $l->title, 'page' => $l->book_page, 'hidden' => (bool) $l->hidden,
                    'version' => $version, 'draft' => $l->draft_version_id !== null];
            }
            $kind = $lessons[$u->id][0]->kind ?? 'lesson'; // unit: the unit is one lesson. section: the page has a fixed order for them.
            if ($u->made && $kind === 'section') {
                $rows = array_merge(array_intersect_key(array_fill_keys(array_map(fn ($k) => $u->local_id.':'.$k, array_keys(MadeLessons::SECTIONS)), null), $rows), $rows);
            }
            $unit = ['id' => $u->local_id, 'title' => $u->made && $kind === 'unit' ? current($rows)['title'] : $u->title, 'part' => $part, 'hidden' => (bool) $u->hidden, 'made' => (bool) $u->made, 'kind' => $kind, 'free' => $free,
                'site' => array_map('strval', array_keys($rows)), 'lessons' => self::slots($rows, $arrange['lessons'][$u->local_id] ?? [])];
            // An added unit goes after the last one of its part.
            $last = $u->made ? array_keys(array_filter(array_column($units, 'part'), fn ($p) => (string) $p === (string) $part)) : [];
            $at = $last ? end($last) + 1 : count($units);
            $units = array_slice($units, 0, $at, true) + [$u->local_id => $unit] + array_slice($units, $at, null, true);
        }

        return self::slots($units, $arrange['units'] ?? []);
    }

    /**
     * Puts the rows named in $order into that order, in the places those rows already take. Rows it does not name stay where
     * they are, so a lesson the site adds later keeps its place. live-merge.js does the same.
     */
    public static function slots(array $rows, array $order): array
    {
        $order = array_values(array_unique(array_filter($order, fn ($id) => isset($rows[$id]))));
        $named = array_flip($order);
        $out = [];
        $n = 0;
        foreach ($rows as $id => $row) {
            $id = isset($named[$id]) ? $order[$n++] : $id;
            $out[$id] = $rows[$id];
        }

        return $out;
    }

    /** What the panel calls a part of a subject. */
    public static function partName(string $part, bool $many): string
    {
        return ['1' => 'الجزء الأول', '2' => 'الجزء الثاني', 'p1' => 'الفصل الدراسي الأول', 'p2' => 'الفصل الدراسي الثاني', 'S1' => 'الفصل الأول', 'S2' => 'الفصل الثاني',
            '' => $many ? 'الفصل الدراسيّ الأول' : 'الدروس'][$part] ?? $part;
    }

    /** Lessons whose content was moved into another one: id => that one. */
    private static function merged(string $key): array
    {
        foreach (Ar::MERGED_LESSONS as $progressKey => $into) {
            if (SyncController::subjectOf($progressKey) === $key) {
                return $into;
            }
        }

        return [];
    }

    /** Counted lessons children do not see now, hidden units included. */
    public static function off(string $key): array
    {
        return self::published($key)['off'] ?? [];
    }

    /** Every lesson children cannot open now: off() and the general exercises of hidden units. */
    public static function gone(string $key): array
    {
        return array_merge(self::off($key), self::published($key)['free'] ?? []);
    }

    /** What the active release hides. Read once for each request. */
    private static function published(string $key): array
    {
        $app = app();
        if (! $app->bound(self::MEMO)) {
            $all = rescue(fn () => DB::table('content_releases')->where('active', true)->pluck('manifest', 'subject_key')->map(fn ($m) => array_intersect_key(self::json($m), ['off' => 1, 'free' => 1, 'made' => 1]))->all(), [], false);
            $app->instance(self::MEMO, $all);
        }

        return $app->make(self::MEMO)[$key] ?? [];
    }

    /** A child's saved progress without the hidden lessons, for counting only: what is saved never changes. */
    public static function visible(string $progressKey, array $data): array
    {
        $key = (string) SyncController::subjectOf($progressKey);
        $off = array_flip(self::gone($key));
        $off += array_filter(Ar::MERGED_LESSONS[$progressKey] ?? [], fn ($into) => isset($off[$into]));
        $made = self::published($key)['made'] ?? [];
        $made += array_flip(array_map(fn ($unit) => 'T:'.$unit, $made)); // and the test of its unit
        foreach (['done', 'skills', 'seen', 'completed', 'units'] as $k) {
            if (isset($data[$k]) && is_array($data[$k])) {
                // An added lesson counts only while it is published.
                $data[$k] = array_filter($data[$k], fn ($id) => ! isset($off[$id]) && (isset($made[$id]) || ! MadeLessons::is((string) $id)), ARRAY_FILTER_USE_KEY);
            }
        }

        return $data;
    }

    /** Lessons of a course that children see now. */
    public static function total(string $progressKey): ?int
    {
        $n = Ar::LESSON_TOTALS[$progressKey] ?? null;

        $key = (string) SyncController::subjectOf($progressKey);

        return $n === null ? null : max(0, $n + count(self::published($key)['made'] ?? []) - count(self::off($key)));
    }

    /** none: nothing was published. ok: the file is the active release. missing or changed: it is not. */
    public static function status(string $key): string
    {
        $r = self::active($key);
        $f = Seo::root().'/'.self::path($key);
        if (! is_file($f)) {
            return $r ? 'missing' : 'none';
        }
        $index = Seo::root().'/'.self::INDEX;

        return $r && hash_equals($r->file_hash, (string) hash_file('sha256', $f)) && is_file($index) && file_get_contents($index) === self::index() ? 'ok' : 'changed';
    }

    // ———— Changing it ————

    /**
     * Saves and publishes what the admin chose. $want: hidden_units and hidden_lessons (ids), units (all ids in order),
     * lessons (unit id => all its lesson ids in order). Returns the release number, or null if nothing differs.
     */
    public static function publish(string $key, array $want, int $seen, ?int $user = null): ?int
    {
        return self::change($key, $seen, function () use ($key, $want, $user) {
            $tree = self::tree($key);
            $known = array_merge(...array_values(array_map(fn ($u) => array_keys($u['lessons']), $tree)) ?: [[]]);
            $same = fn (array $a, array $b) => count($a) === count($b) && ! array_diff($a, $b) && count(array_unique($a)) === count($a);
            foreach ($tree as $id => $u) {
                if (! $same($want['lessons'][$id] ?? [], array_keys($u['lessons']))) {
                    throw new RuntimeException('تغيّرت دروس هذه المادة منذ فتحت الصفحة. أعد فتحها ثم جرّب.');
                }
            }
            if (! $same($want['units'], array_keys($tree)) || array_diff($want['hidden_units'], array_keys($tree)) || array_diff($want['hidden_lessons'], $known)) {
                throw new RuntimeException('تغيّرت دروس هذه المادة منذ فتحت الصفحة. أعد فتحها ثم جرّب.');
            }
            $parts = fn (array $ids) => array_map(fn ($id) => $tree[$id]['part'], $ids);
            if ($parts($want['units']) !== $parts(array_keys($tree))) {
                throw new RuntimeException('لا يمكن نقل وحدة من جزء إلى جزء آخر.');
            }
            foreach ($tree as $id => $u) {
                if ($u['kind'] === 'section' && $want['lessons'][$id] !== $u['site']) {
                    throw new RuntimeException('ترتيب أقسام الوحدة ثابت في صفحات هذه المادة.');
                }
            }
            $before = self::signature($tree);
            // Labs and adventures are not in this list, and are hidden on their own (hidePlay).
            $ids = DB::table('content_lessons')->where('subject_key', $key)->where('hidden', true)->get(['local_id', 'kind'])->filter(fn ($l) => MadeLessons::isPlay($l->kind))->pluck('local_id')->all();
            $want['hidden_lessons'] = array_merge($want['hidden_lessons'], $ids);
            $hide = fn (string $table, array $ids) => [
                DB::table($table)->where('subject_key', $key)->where('hidden', true)->whereNotIn('local_id', $ids)->update(['hidden' => false, 'updated_at' => now()]),
                DB::table($table)->where('subject_key', $key)->where('hidden', false)->whereIn('local_id', $ids)->update(['hidden' => true, 'updated_at' => now()]),
            ];
            $hide('content_units', $want['hidden_units']);
            $hide('content_lessons', $want['hidden_lessons']);
            self::arrange($key, $want['units'], $want['lessons']);
            if (self::signature(self::tree($key)) === $before) {
                return null;
            }

            return self::release($key, $user);
        });
    }

    /** Back to the lessons as the site's own files have them. It is a release too, so it can be undone. */
    public static function original(string $key, int $seen, ?int $user = null): ?int
    {
        return self::change($key, $seen, function () use ($key, $user) {
            if (! self::active($key)) {
                return null;
            }
            self::reset($key, []);

            return self::release($key, $user);
        });
    }

    /** Puts an earlier release back, with the same file, byte for byte. */
    public static function restore(string $key, int $id, int $seen): ?int
    {
        return self::change($key, $seen, function () use ($key, $id) {
            $r = DB::table('content_releases')->where('subject_key', $key)->where('id', $id)->first();
            if (! $r || $r->active) {
                return null;
            }
            if (! hash_equals($r->file_hash, hash('sha256', $r->body))) {
                throw new RuntimeException('هذا الإصدار تالف في قاعدة البيانات، فلم يُسترجع.');
            }
            self::reset($key, self::json($r->manifest));
            self::activate($key, $id);

            return (int) $r->no;
        });
    }

    /** Publishes the draft of one lesson, on top of what is published now. */
    public static function publishDraft(string $key, string $lesson, int $version, ?int $user = null): ?int
    {
        return self::change($key, null, function () use ($key, $lesson, $version, $user) {
            $l = DB::table('content_lessons')->where('key', $key.'/'.$lesson)->whereNull('removed_at')->lockForUpdate()->first(['key', 'kind', 'made', 'site_version_id', 'live_version_id', 'draft_version_id']);
            if (! $l || (int) $l->draft_version_id !== $version) {
                throw new RuntimeException('حُفظ تعديل آخر على هذا الدرس منذ فتحت الصفحة. راجعه ثم انشر.');
            }
            if ($l->made) {
                $v = DB::table('content_versions')->where('id', $version)->first(['payload', 'attached']);
                $need = MadeLessons::missing(LessonForm::lesson($v->payload, $v->attached, $l->kind, $l->key), (string) DB::table('content_subjects')->where('key', $key)->value('shape'));
                if ($need) {
                    throw new RuntimeException('لم يُنشر بعد. ينقصه: '.implode('، ', $need).'.');
                }
            }
            DB::table('content_versions')->where('id', $l->live_version_id)->update(['state' => 'archived', 'updated_at' => now()]);
            DB::table('content_versions')->where('id', $version)->update(['state' => 'published', 'published_at' => now(), 'published_by' => $user, 'updated_at' => now()]);
            DB::table('content_lessons')->where('key', $l->key)->update(['live_version_id' => $version, 'draft_version_id' => null, 'updated_at' => now()]);

            return self::release($key, $user);
        });
    }

    /** The name of a unit that the admin added. Children see it at once if the unit has a published lesson; else it is only kept. */
    public static function rename(string $key, string $unit, string $title, ?int $user = null): ?int
    {
        return self::change($key, null, function () use ($key, $unit, $title, $user) {
            $u = DB::table('content_units')->where('subject_key', $key)->where('local_id', $unit)->where('made', true)->whereNull('removed_at')->first(['id', 'title']);
            if (! $u || $title === '') {
                throw new RuntimeException($u ? 'اكتب اسم الوحدة.' : 'هذه الوحدة لم تعد في المادة. أعد فتح الصفحة ثم جرّب.');
            }
            if ($u->title === $title) {
                return null;
            }
            DB::table('content_units')->where('id', $u->id)->update(['title' => $title, 'updated_at' => now()]);

            return isset(self::tree($key)[$unit]) ? self::release($key, $user) : null;
        });
    }

    /** Takes a published lab or adventure away from the children, or gives it back. */
    public static function hidePlay(string $key, string $id, bool $hidden, ?int $user = null): ?int
    {
        return self::change($key, null, function () use ($key, $id, $hidden, $user) {
            $l = DB::table('content_lessons')->where('key', $key.'/'.$id)->whereNull('removed_at')->first(['key', 'kind', 'hidden', 'live_version_id']);
            if (! $l || ! MadeLessons::isPlay($l->kind) || $l->live_version_id === null) {
                throw new RuntimeException('هذا النشاط غير منشور الآن. أعد فتح الصفحة.');
            }
            if ((bool) $l->hidden === $hidden) {
                return null;
            }
            DB::table('content_lessons')->where('key', $l->key)->update(['hidden' => $hidden, 'updated_at' => now()]);

            return self::release($key, $user);
        });
    }

    /** The published file as it would be with this version of the lesson, which is shown even if it is hidden. Nothing is saved. */
    public static function preview(string $key, string $lesson, int $version): string
    {
        $l = DB::table('content_lessons as l')->leftJoin('content_units as u', 'u.id', '=', 'l.unit_id')->where('l.key', $key.'/'.$lesson)->first(['l.site_version_id', 'l.made', 'l.kind', 'u.local_id as unit', 'u.title', 'u.part', 'u.made as unit_made']);
        $r = self::active($key);
        $m = $r ? self::json($r->manifest) : ['hidden' => ['units' => [], 'lessons' => []], 'order' => [], 'lessons' => []];
        $m['hidden'] = ['units' => array_values(array_diff($m['hidden']['units'], [$l->unit])), 'lessons' => array_values(array_diff($m['hidden']['lessons'], [$lesson]))];
        $m['lessons'] = array_filter([$lesson => $version === (int) $l->site_version_id && ! $l->made ? null : $version] + $m['lessons']);
        if (MadeLessons::isPlay($l->kind)) {
            $m['play'] = array_values(array_unique([...$m['play'] ?? [], $lesson]));
            $m['open'] = $lesson;
        } elseif ($l->made) {
            $m['made'] = ($m['made'] ?? []) + [$lesson => $l->unit];
            $m['units'] = ($m['units'] ?? []) + ($l->unit_made ? [$l->unit => ['title' => $l->title, 'part' => (string) $l->part]] : []);
        }

        return self::body($key, 0, $m);
    }

    /** Writes the files of the active release again, if someone deleted or changed them. */
    public static function rewrite(string $key): void
    {
        self::change($key, null, fn () => 0);
    }

    /** One change at a time for all subjects (they share the home page file), and the files with it or nothing at all. */
    private static function change(string $key, ?int $seen, callable $do): ?int
    {
        return DB::transaction(function () use ($key, $seen, $do) {
            $rows = DB::table('content_subjects')->orderBy('key')->lockForUpdate()->pluck('removed_at', 'key');
            if (! in_array($key, self::READY, true) || ! $rows->has($key) || $rows[$key] !== null) {
                throw new RuntimeException('هذه المادة غير جاهزة للنشر من اللوحة بعد.');
            }
            if ($seen !== null && (int) (self::active($key)->id ?? 0) !== $seen) {
                throw new RuntimeException('نُشر تعديل آخر منذ فتحت الصفحة. راجعه ثم أعد تعديلك.');
            }
            $no = $do();
            if ($no !== null && $r = self::active($key)) {
                self::write([self::path($key) => $r->body, self::INDEX => self::index()]);
            }
            app()->forgetInstance(self::MEMO);

            return $no;
        });
    }

    private static function signature(array $tree): string
    {
        return json_encode([array_keys($tree), array_map(fn ($u) => [$u['hidden'], array_map(fn ($l) => [$l['hidden'], $l['version']], $u['lessons'])], $tree)]);
    }

    /** Keeps an order only where it differs from the site's. */
    private static function arrange(string $key, array $units, array $lessons): void
    {
        $tree = self::tree($key, arranged: false);
        $site = array_map('strval', array_keys($tree));
        $keep = array_filter(['units' => $units === $site ? null : $units,
            'lessons' => array_filter($lessons, fn ($ids, $u) => isset($tree[$u]) && $ids !== $tree[$u]['site'], ARRAY_FILTER_USE_BOTH) ?: null]);
        DB::table('content_subjects')->where('key', $key)->update(['arrange' => $keep ? json_encode($keep) : null, 'updated_at' => now()]);
    }

    /** Hidden rows, order and lesson versions exactly as the manifest says; an empty one is the site itself. */
    private static function reset(string $key, array $m): void
    {
        foreach (['content_units' => $m['hidden']['units'] ?? [], 'content_lessons' => $m['hidden']['lessons'] ?? []] as $table => $ids) {
            DB::table($table)->where('subject_key', $key)->update(['hidden' => false]);
            DB::table($table)->where('subject_key', $key)->whereIn('local_id', $ids)->update(['hidden' => true]);
        }
        DB::table('content_subjects')->where('key', $key)->update(['arrange' => empty($m['order']) ? null : json_encode($m['order']), 'updated_at' => now()]);
        $versions = $m['lessons'] ?? [];
        foreach (DB::table('content_lessons')->where('subject_key', $key)->get(['key', 'local_id', 'made', 'site_version_id', 'live_version_id', 'draft_version_id']) as $l) {
            if ($l->made && ! isset($versions[$l->local_id])) {
                // It was not there then: children stop seeing it, and the admin keeps it as a draft.
                if ($l->live_version_id !== null) {
                    DB::table('content_versions')->where('id', $l->live_version_id)->update(['state' => $l->draft_version_id ? 'archived' : 'draft', 'updated_at' => now()]);
                    DB::table('content_lessons')->where('key', $l->key)->update(['live_version_id' => null, 'draft_version_id' => $l->draft_version_id ?? $l->live_version_id, 'updated_at' => now()]);
                }

                continue;
            }
            $v = (int) ($versions[$l->local_id] ?? $l->site_version_id);
            if ($v !== (int) $l->live_version_id && DB::table('content_versions')->where('id', $v)->where('lesson_key', $l->key)->exists()) {
                DB::table('content_versions')->where('id', $l->live_version_id)->update(['state' => 'archived', 'updated_at' => now()]);
                DB::table('content_versions')->where('id', $v)->update(['state' => 'published', 'updated_at' => now()]);
                DB::table('content_lessons')->where('key', $l->key)->update(['live_version_id' => $v, 'updated_at' => now()]);
            }
        }
        foreach ($m['units'] ?? [] as $id => $u) {
            DB::table('content_units')->where('subject_key', $key)->where('local_id', $id)->where('made', true)->update(['title' => $u['title']]);
        }
        // What is published is no draft.
        DB::table('content_lessons')->where('subject_key', $key)->whereColumn('draft_version_id', 'live_version_id')->update(['draft_version_id' => null]);
    }

    // ———— The files ————

    private static function release(string $key, ?int $user): int
    {
        $tree = self::tree($key);
        $seen = [];
        $m = ['hidden' => ['units' => [], 'lessons' => []], 'order' => self::json(DB::table('content_subjects')->where('key', $key)->value('arrange')), 'off' => [], 'free' => [],
            // Added lessons with their units, and added units with their names.
            'made' => [], 'units' => [],
            // Every lesson that is not the site's version, also the foundations and the general exercises, which are not in the tree.
            'lessons' => DB::table('content_lessons')->where('subject_key', $key)->whereNull('removed_at')->whereColumn('live_version_id', '!=', 'site_version_id')->orderBy('sort')
                ->pluck('live_version_id', 'local_id')->map(fn ($v) => (int) $v)->all()];
        foreach ($tree as $id => $u) {
            $part = (string) $u['part'];
            $seen[$part] ??= 0;
            $left = 0;
            if ($u['hidden']) {
                $m['hidden']['units'][] = (string) $id;
            }
            if ($u['made']) {
                $m['units'][$id] = ['title' => $u['title'], 'part' => (string) $u['part']];
            }
            foreach ($u['lessons'] as $lid => $l) {
                if ($l['made']) {
                    $m['made'][$lid] = (string) $id;
                }
                if ($l['hidden']) {
                    $m['hidden']['lessons'][] = (string) $lid;
                }
                if ($u['hidden'] || $l['hidden']) {
                    $m['off'][] = (string) $lid;
                } else {
                    $left++;
                }
            }
            $seen[$part] += $left;
            if (! $left) {
                array_push($m['free'], ...$u['free']);
            }
        }
        foreach (DB::table('content_lessons')->where('subject_key', $key)->where('made', true)->whereNull('removed_at')->whereNotNull('live_version_id')->orderBy('sort')->get(['local_id', 'kind', 'hidden']) as $l) {
            if (MadeLessons::isPlay($l->kind)) {
                $m['play'][] = $l->local_id;
                $l->hidden && $m['hidden']['lessons'][] = $l->local_id;
            }
        }
        if (! $seen || min($seen) < 1) {
            throw new RuntimeException('لا يمكن إخفاء كل دروس جزء كامل. أبقِ درسًا واحدًا ظاهرًا على الأقل في كل جزء.');
        }
        $no = 1 + (int) DB::table('content_releases')->where('subject_key', $key)->max('no');
        $body = self::body($key, $no, $m);
        $bits = array_filter(['وحدات مخفية: ' => count($m['hidden']['units']), 'دروس مخفية: ' => count($m['off']), 'دروس مضافة: ' => count($m['made']), 'دروس معدّلة: ' => count($m['lessons']) - count($m['made']) - count($m['play'] ?? []),
            'مختبرات ومغامرات مضافة: ' => count(array_diff($m['play'] ?? [], $m['hidden']['lessons']))]);
        $note = implode('، ', [...array_map(fn ($t, $n) => $t.$n, array_keys($bits), $bits), ...($m['order'] ? ['ترتيب معدّل'] : [])]) ?: 'دروس الموقع كما هي';
        $id = DB::table('content_releases')->insertGetId(['subject_key' => $key, 'no' => $no, 'manifest' => json_encode($m, JSON_UNESCAPED_UNICODE), 'body' => $body,
            'file_hash' => hash('sha256', $body), 'note' => $note, 'created_by' => $user, 'created_at' => now(), 'updated_at' => now()]);
        self::activate($key, $id);

        return $no;
    }

    private static function activate(string $key, int $id): void
    {
        DB::table('content_releases')->where('subject_key', $key)->where('active', true)->update(['active' => false, 'updated_at' => now()]);
        DB::table('content_releases')->where('id', $id)->update(['active' => true, 'activated_at' => now(), 'updated_at' => now()]);
    }

    /** The subject's file. Lesson text goes in as it is stored, never decoded and encoded again. */
    private static function body(string $key, int $no, array $m): string
    {
        $lessons = [];
        $play = array_values(array_diff($m['play'] ?? [], $m['hidden']['lessons']));
        foreach (array_diff_key($m['lessons'], array_flip(array_diff($m['play'] ?? [], $play))) as $id => $version) {
            $v = DB::table('content_versions')->where('id', $version)->where('lesson_key', $key.'/'.$id)->first(['payload', 'attached', 'payload_hash']);
            $site = DB::table('content_versions as v')->join('content_lessons as l', 'l.site_version_id', '=', 'v.id')->join('content_subjects as s', 's.key', '=', 'l.subject_key')->where('l.key', $key.'/'.$id)->first(['v.payload', 'v.attached', 'l.kind', 'l.made', 's.shape']);
            if (! $v || ! $site || ! hash_equals($v->payload_hash, hash('sha256', $v->payload."\n".$v->attached)) || ! self::fits(json_decode($v->payload), json_decode($site->payload))) {
                throw new RuntimeException('الدرس '.$id.' ناقص أو تالف، فلم يُنشر شيء.');
            }
            $bank = is_object($a = json_decode((string) $v->attached)) && isset($a->qbank) ? ',"qbank":'.self::enc($a->qbank) : '';
            $of = fn (object $x) => LessonForm::lesson($x->payload, $x->attached, $site->kind, $key.'/'.$id);
            $more = '';
            foreach (LessonForm::extra($of($v), $of($site), $site->shape) as $k => $x) {
                $more .= ',"'.$k.'":'.self::enc($x);
            }
            $lessons[] = self::enc((string) $id).':{"data":'.($site->made ? MadeLessons::lean($v->payload, $site->shape) : $v->payload).$bank.$more.'}';
        }
        $made = empty($m['made']) ? '' : ',"added":'.self::enc(['units' => array_map(fn ($id, $u) => ['id' => (string) $id] + $u, array_keys($m['units'] ?? []), $m['units'] ?? []), 'lessons' => $m['made']]);
        $json = '{"lessons":{'.implode(',', $lessons).'},"order":'.self::enc((object) $m['order']).',"hidden":'.self::enc($m['hidden']).$made.($play ? ',"play":'.self::enc($play) : '').(isset($m['open']) ? ',"open":'.self::enc($m['open']) : '').'}';

        return "/* Written by the admin panel (LiveContent.php). Deleting this file brings the site's own lessons back. */\n"
            .'window.BUSTAN_LIVE&&BUSTAN_LIVE('.self::enc($key).','.$no.',"'.self::hash($json).'",'.json_encode($json, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR).");\n";
    }

    /** The home page only needs which lessons are hidden, added ones, their order and changed titles. */
    private static function index(): string
    {
        $all = [];
        foreach (DB::table('content_releases')->where('active', true)->orderBy('subject_key')->get(['subject_key', 'manifest']) as $r) {
            $m = self::json($r->manifest);
            $tree = empty($m['order']) && empty($m['made']) ? [] : self::tree($r->subject_key);
            $row = array_filter(['off' => $m['off'] ?? [], 'add' => empty($m['made']) ? [] : self::additions($tree), 'order' => empty($m['order']) ? [] : array_map('strval', array_merge(...array_values(array_map(fn ($u) => array_keys($u['lessons']), $tree)))),
                'titles' => array_filter(array_map(fn ($v) => self::title($v), array_diff_key($m['lessons'] ?? [], $m['made'] ?? [], array_flip($m['play'] ?? []))))]);
            if ($row) {
                $all[$r->subject_key] = $row;
            }
        }
        $json = self::enc((object) $all);

        return "/* Written by the admin panel (LiveContent.php). */\n"
            .'window.BUSTAN_LIVE_INDEX&&BUSTAN_LIVE_INDEX("'.self::hash($json).'",'.json_encode($json, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR).");\n";
    }

    /** Added lessons for the home page: [id, title, the lesson before it, a lesson of the site in the same unit or null, the unit's name]. */
    private static function additions(array $tree): array
    {
        $out = [];
        $before = null;
        foreach ($tree as $u) {
            $own = array_filter($u['lessons'], fn ($l) => ! $l['made']);
            foreach ($u['lessons'] as $id => $l) {
                if ($l['made']) {
                    $out[] = [(string) $id, $u['kind'] === 'section' ? MadeLessons::SECTIONS[explode(':', (string) $id)[1]] : $l['title'], $before, $own ? (string) array_key_first($own) : null, $u['title']];
                }
                $before = (string) $id;
            }
        }

        return $out;
    }

    public static function title(int $version): ?string
    {
        $p = json_decode((string) DB::table('content_versions')->where('id', $version)->value('payload'));

        return is_string($t = $p->t ?? $p->title ?? $p->item->title ?? $p->unit->title ?? null) ? trim(preg_replace('/\s+/u', ' ', $t)) : null;
    }

    /** A lesson stored in halves (item and content, unit and content, section and listen) has no id of its own: every half must fit. */
    public static function fits(mixed $new, mixed $site): bool
    {
        if (! self::whole($new, $site)) {
            return false;
        }
        foreach (property_exists($site, 'id') ? [] : get_object_vars($site) as $k => $v) {
            if (is_object($v) && ! self::whole($new->$k, $v)) {
                return false;
            }
        }

        return true;
    }

    /** The same id and every field the site's own lesson has, of the same kind, and no list or text was emptied. */
    private static function whole(mixed $new, mixed $site): bool
    {
        if (! is_object($new) || ! is_object($site) || ($new->id ?? null) !== ($site->id ?? null)) {
            return false;
        }
        $kind = fn ($v) => is_int($v) || is_float($v) ? 'number' : gettype($v);
        foreach (get_object_vars($site) as $k => $v) {
            if (! isset($new->$k) !== ($v === null) || $kind($new->$k ?? null) !== $kind($v) || (is_array($v) && $v && ! $new->$k) || (is_string($v) && trim($v) !== '' && trim($new->$k) === '')) {
                return false;
            }
        }

        return true;
    }

    /** Two 32-bit FNV-1a sums over the text as JavaScript sees it, and its length. live-merge.js computes the same. */
    public static function hash(string $s): string
    {
        $u = unpack('v*', mb_convert_encoding($s, 'UTF-16LE', 'UTF-8')) ?: [];
        $a = 0x811C9DC5;
        $b = 0x9DC5811C;
        $i = 0;
        foreach ($u as $c) {
            $a = (($a ^ $c) * 0x01000193) & 0xFFFFFFFF;
            $b = (($b ^ ($c + $i++)) * 0x01000193) & 0xFFFFFFFF;
        }

        return sprintf('%08x%08x-%d', $a, $b, $i);
    }

    private static function enc(mixed $v): string
    {
        return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }

    private static function json(?string $s): array
    {
        return is_array($v = json_decode((string) $s, true)) ? $v : [];
    }

    /** All of the files or none: each is written beside its place and read back first, and put back as it was if a later one fails. */
    private static function write(array $files): void
    {
        $root = Seo::root();
        $done = $tmp = [];
        try {
            if (! is_dir($root)) {
                throw new RuntimeException;
            }
            foreach ($files as $path => $body) {
                $f = $root.'/'.$path;
                if (! is_dir(dirname($f)) && ! @mkdir(dirname($f), 0755, true) && ! is_dir(dirname($f))) {
                    throw new RuntimeException;
                }
                $tmp[$f] = $f.'.'.bin2hex(random_bytes(4)).'.tmp';
                if (@file_put_contents($tmp[$f], $body) !== strlen($body) || file_get_contents($tmp[$f]) !== $body) {
                    throw new RuntimeException;
                }
                @chmod($tmp[$f], 0644);
            }
            foreach ($tmp as $f => $t) {
                $old = is_file($f) ? (string) file_get_contents($f) : null;
                if (! @rename($t, $f)) {
                    throw new RuntimeException;
                }
                $done[$f] = $old;
            }
        } catch (\Throwable $e) {
            foreach ($done as $f => $old) {
                $old === null ? @unlink($f) : @file_put_contents($f, $old);
            }
            foreach ($tmp as $t) {
                @unlink($t);
            }
            throw new RuntimeException('تعذّرت الكتابة في ملفات الموقع، فلم يتغيّر شيء.', 0, $e);
        }
    }
}
