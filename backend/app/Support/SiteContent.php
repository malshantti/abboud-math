<?php

namespace App\Support;

use Generator;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * The site's lessons in the database: reads the file of tools/content-snapshot.cjs, stores it, and writes it back.
 * What comes out is byte for byte what went in; the import checks that itself and undoes everything if it is not so.
 */
class SiteContent
{
    public const SCHEMA = 'bustan-content/1';

    private const FIELDS = [
        'subject' => ['key', 'grade', 'subject', 'shape', 'sort', 'data'],
        'unit' => ['subject', 'id', 'title', 'part', 'sort', 'data'],
        'lesson' => ['key', 'subject', 'unit', 'id', 'kind', 'title', 'page', 'sort', 'payload', 'attached', 'hash', 'review'],
    ];

    /** Reads and checks the whole file. Nothing is written if any part of it is wrong. */
    public static function read(string $file): array
    {
        $h = is_file($file) ? @gzopen($file, 'rb') : false;
        if (! $h) {
            throw new RuntimeException('Cannot open the file: '.$file);
        }
        $out = ['subject' => [], 'unit' => [], 'lesson' => []];
        $head = $end = null;
        $sha = hash_init('sha256');
        try {
            for ($n = 1; ($line = gzgets($h)) !== false; $n++) {
                $row = json_decode($line, true);
                $t = is_array($row) ? ($row['t'] ?? null) : null;
                if ($end !== null || $t === null || ($n === 1) !== ($t === 'head')) {
                    throw new RuntimeException("Line $n is not what it should be");
                }
                if ($t === 'end') {
                    $end = $row['sha256'] ?? '';

                    continue;
                }
                hash_update($sha, $line);
                if ($t === 'head') {
                    $head = $row;
                } else {
                    $out[$t][] = self::row($t, $row, $n);
                }
            }
        } finally {
            gzclose($h);
        }
        if (($head['schema'] ?? null) !== self::SCHEMA) {
            throw new RuntimeException('Not a content file, or one of another kind');
        }
        $sha = hash_final($sha);
        if ($end === null || ! hash_equals($sha, (string) $end)) {
            throw new RuntimeException('The file is incomplete or was changed');
        }
        foreach (['subject', 'unit', 'lesson'] as $t) {
            if (! $out[$t] || count($out[$t]) !== ($head[$t.'s'] ?? null)) {
                throw new RuntimeException("The number of {$t}s is wrong");
            }
        }
        self::check($out);

        return $out + ['sha256' => $sha];
    }

    private static function row(string $t, array $row, int $n): array
    {
        if (! isset(self::FIELDS[$t]) || array_keys($row) !== ['t', ...self::FIELDS[$t]]) {
            throw new RuntimeException("Line $n has other fields than expected");
        }
        foreach (['data', 'payload', 'attached'] as $f) {
            if (isset($row[$f]) && (! is_string($row[$f]) || ! is_array(json_decode($row[$f], true)))) {
                throw new RuntimeException("Line $n: $f is not readable");
            }
        }

        return $row;
    }

    private static function check(array $d): void
    {
        $subjects = array_flip(array_column($d['subject'], 'key'));
        $units = [];
        foreach ($d['unit'] as $u) {
            $units[$u['subject']."\t".$u['id']] = isset($subjects[$u['subject']]);
        }
        $keys = [];
        foreach ($d['lesson'] as $l) {
            if (! isset($subjects[$l['subject']]) || $l['key'] !== $l['subject'].'/'.$l['id'] || ($l['unit'] !== null && ! isset($units[$l['subject']."\t".$l['unit']]))) {
                throw new RuntimeException($l['key'].': its subject or unit is not in the file');
            }
            if ($l['hash'] !== hash('sha256', $l['payload']."\n".$l['attached'])) {
                throw new RuntimeException($l['key'].': its hash does not match its text');
            }
            $keys[$l['key']] = true;
        }
        if (count($subjects) !== count($d['subject']) || count($units) !== count($d['unit']) || count($keys) !== count($d['lesson']) || in_array(false, $units, true)) {
            throw new RuntimeException('Something is in the file twice, or a unit has no subject');
        }
    }

    /**
     * Stores the file. Running it again with the same file writes nothing; a changed lesson gets a new version and keeps the old one.
     * A lesson an admin has published from the panel stays the live one: the site's new version is only added beside it.
     *
     * @return array{new:int,changed:int,same:int,removed:array<int,string>,details:int}
     */
    public static function import(array $d, bool $write = true, bool $allowRemoved = false): array
    {
        return DB::transaction(function () use ($d, $write, $allowRemoved) {
            $now = now();
            $lessons = DB::table('content_lessons')->where('made', false)->lockForUpdate()->get()->keyBy('key'); // not the ones added in the panel (MadeLessons.php)
            $gone = $lessons->whereNull('removed_at')->keys()->diff(array_column($d['lesson'], 'key'))->sort()->values()->all();
            if ($gone && $write && ! $allowRemoved) {
                throw new RuntimeException(count($gone).' lessons are in the database but not in the file, e.g. '.implode(', ', array_slice($gone, 0, 5)).'. If they really left the site, run again with --allow-removed (nothing is deleted).');
            }
            $r = ['new' => 0, 'changed' => 0, 'same' => 0, 'removed' => $gone, 'details' => 0];

            $r['details'] += self::sync('content_subjects', DB::table('content_subjects')->get()->keyBy('key'), array_combine(array_column($d['subject'], 'key'), array_map(fn ($s) => [
                'key' => $s['key'], 'grade' => $s['grade'], 'subject' => $s['subject'], 'shape' => $s['shape'], 'sort' => $s['sort'], 'data' => $s['data'],
            ], $d['subject'])), 'key', $write);

            $ref = fn ($u) => $u->subject_key."\t".$u->local_id;
            $r['details'] += self::sync('content_units', DB::table('content_units')->where('made', false)->get()->keyBy($ref), array_combine(array_map(fn ($u) => $u['subject']."\t".$u['id'], $d['unit']), array_map(fn ($u) => [
                'subject_key' => $u['subject'], 'local_id' => $u['id'], 'title' => $u['title'], 'part' => $u['part'], 'sort' => $u['sort'], 'data' => $u['data'],
            ], $d['unit'])), 'id', $write);
            $unitIds = DB::table('content_units')->get(['id', 'subject_key', 'local_id'])->keyBy($ref);

            $rows = [];
            foreach ($d['lesson'] as $l) {
                $rows[$l['key']] = [
                    'key' => $l['key'], 'subject_key' => $l['subject'], 'unit_id' => $l['unit'] === null ? null : ($unitIds[$l['subject']."\t".$l['unit']]->id ?? 0),
                    'local_id' => $l['id'], 'kind' => $l['kind'], 'title' => $l['title'], 'book_page' => $l['page'], 'sort' => $l['sort'],
                ];
            }
            $added = count(array_diff_key($rows, $lessons->all()));
            $r['details'] += self::sync('content_lessons', $lessons, $rows, 'key', $write) - $added;

            $have = DB::table('content_versions')->join('content_lessons', 'content_lessons.site_version_id', '=', 'content_versions.id')
                ->get(['content_versions.lesson_key', 'content_versions.payload_hash', 'content_versions.review_hash'])->keyBy('lesson_key');
            $todo = [];
            foreach ($d['lesson'] as $l) {
                $v = $have[$l['key']] ?? null;
                if ($v && $v->payload_hash === $l['hash'] && $v->review_hash === $l['review']) {
                    $r['same']++;
                } else {
                    $r[$v ? 'changed' : 'new']++;
                    $todo[$l['key']] = $l;
                }
            }
            if (! $write) {
                return $r;
            }
            foreach (array_chunk($todo, 40, true) as $chunk) {
                self::versions($chunk, $lessons, $now);
            }

            $sha = hash_init('sha256');
            foreach (self::lines() as $line) {
                hash_update($sha, $line);
            }
            if (! hash_equals($d['sha256'], hash_final($sha))) {
                throw new RuntimeException('What was stored does not read back as the file. Nothing was kept.');
            }

            return $r;
        });
    }

    /** Adds and updates rows, and marks (never deletes) the ones the file no longer has. Returns how many differ. */
    private static function sync(string $table, $have, array $want, string $id, bool $write): int
    {
        $n = 0;
        $new = [];
        foreach ($want as $k => $row) {
            $old = $have[$k] ?? null;
            if (! $old) {
                $n++;
                $new[] = $row + ['created_at' => now(), 'updated_at' => now()];

                continue;
            }
            $diff = array_filter($row, fn ($v, $f) => ($v === null ? null : (string) $v) !== ($old->$f === null ? null : (string) $old->$f), ARRAY_FILTER_USE_BOTH);
            if ($old->removed_at !== null) {
                $diff['removed_at'] = null;
            }
            if ($diff) {
                $n++;
                $write && DB::table($table)->where($id, $old->$id)->update($diff + ['updated_at' => now()]);
            }
        }
        if ($write) {
            foreach (array_chunk($new, 40) as $chunk) {
                DB::table($table)->insert($chunk);
            }
        }
        foreach ($have as $k => $old) {
            if (! isset($want[$k]) && $old->removed_at === null) {
                $n++;
                $write && DB::table($table)->where($id, $old->$id)->update(['removed_at' => now(), 'updated_at' => now()]);
            }
        }

        return $n;
    }

    /** One new «site» version for each lesson. It goes live only where the live version also came from the site. */
    private static function versions(array $chunk, $lessons, $now): void
    {
        $last = DB::table('content_versions')->whereIn('lesson_key', array_keys($chunk))->groupBy('lesson_key')->selectRaw('lesson_key, max(no) as n')->pluck('n', 'lesson_key');
        $insert = $live = [];
        foreach ($chunk as $key => $l) {
            $old = $lessons[$key] ?? null;
            $live[$key] = ! $old || $old->live_version_id === null || (int) $old->live_version_id === (int) $old->site_version_id;
            $insert[] = [
                'lesson_key' => $key, 'no' => (int) ($last[$key] ?? 0) + 1, 'origin' => 'site', 'state' => $live[$key] ? 'published' : 'archived',
                'payload' => $l['payload'], 'attached' => $l['attached'], 'payload_hash' => $l['hash'], 'review_hash' => $l['review'],
                'based_on' => $old->site_version_id ?? null, 'published_at' => $live[$key] ? $now : null, 'created_at' => $now, 'updated_at' => $now,
            ];
        }
        DB::table('content_versions')->insert($insert);
        $ids = DB::table('content_versions')->whereIn('lesson_key', array_keys($chunk))->groupBy('lesson_key')->selectRaw('lesson_key, max(id) as n')->pluck('n', 'lesson_key');
        foreach ($chunk as $key => $l) {
            $old = $lessons[$key]->live_version_id ?? null;
            if ($live[$key] && $old !== null) {
                DB::table('content_versions')->where('id', $old)->update(['state' => 'archived', 'updated_at' => $now]);
            }
            DB::table('content_lessons')->where('key', $key)->update(['site_version_id' => $ids[$key]] + ($live[$key] ? ['live_version_id' => $ids[$key]] : []) + ['updated_at' => $now]);
        }
    }

    /** The lines of the file, from the database, up to but without the last one (its hash). */
    public static function lines(): Generator
    {
        $line = fn (string $t, array $row) => json_encode(['t' => $t] + $row, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_LINE_TERMINATORS | JSON_THROW_ON_ERROR)."\n";
        $subjects = DB::table('content_subjects')->whereNull('removed_at')->orderBy('sort')->get();
        $count = fn (string $table) => DB::table($table)->where('made', false)->whereNull('removed_at')->count();
        yield $line('head', ['schema' => self::SCHEMA, 'subjects' => $subjects->count(), 'units' => $count('content_units'), 'lessons' => $count('content_lessons')]);
        foreach ($subjects as $s) {
            yield $line('subject', ['key' => $s->key, 'grade' => (int) $s->grade, 'subject' => $s->subject, 'shape' => $s->shape, 'sort' => (int) $s->sort, 'data' => $s->data]);
        }
        foreach ($subjects as $s) {
            foreach (DB::table('content_units')->where('subject_key', $s->key)->where('made', false)->whereNull('removed_at')->orderBy('sort')->get() as $u) {
                yield $line('unit', ['subject' => $u->subject_key, 'id' => $u->local_id, 'title' => $u->title, 'part' => $u->part, 'sort' => (int) $u->sort, 'data' => $u->data]);
            }
        }
        foreach ($subjects as $s) {
            $rows = DB::table('content_lessons as l')->join('content_versions as v', 'v.id', '=', 'l.site_version_id')->leftJoin('content_units as u', 'u.id', '=', 'l.unit_id')
                ->where('l.subject_key', $s->key)->where('l.made', false)->whereNull('l.removed_at')->orderBy('l.sort')
                ->get(['l.key', 'l.subject_key', 'u.local_id as unit', 'l.local_id', 'l.kind', 'l.title', 'l.book_page', 'l.sort', 'v.payload', 'v.attached', 'v.payload_hash', 'v.review_hash']);
            foreach ($rows as $l) {
                yield $line('lesson', ['key' => $l->key, 'subject' => $l->subject_key, 'unit' => $l->unit, 'id' => $l->local_id, 'kind' => $l->kind, 'title' => $l->title, 'page' => $l->book_page,
                    'sort' => (int) $l->sort, 'payload' => $l->payload, 'attached' => $l->attached, 'hash' => $l->payload_hash, 'review' => $l->review_hash]);
            }
        }
    }

    /** Writes the same file back from the database. Returns its sha256. */
    public static function export(string $file): string
    {
        $h = @gzopen($file.'.part', 'wb9');
        if (! $h) {
            throw new RuntimeException('Cannot write the file: '.$file);
        }
        $sha = hash_init('sha256');
        foreach (self::lines() as $line) {
            hash_update($sha, $line);
            if (gzwrite($h, $line) !== strlen($line)) {
                throw new RuntimeException('Cannot write the file: '.$file);
            }
        }
        $sha = hash_final($sha);
        gzwrite($h, json_encode(['t' => 'end', 'sha256' => $sha])."\n");
        if (! gzclose($h) || ! rename($file.'.part', $file)) {
            throw new RuntimeException('Cannot write the file: '.$file);
        }

        return $sha;
    }
}
