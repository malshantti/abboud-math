<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

/**
 * Earlier versions of a student_progress value, kept so support can restore one.
 *
 * Best effort: history never makes a save fail. Without the table (code deployed before `php artisan migrate`) nothing is
 * written, and any error while writing is logged and ignored. Settings keys have no history.
 * Ordinary versions (reason merge/replace): at most one every EVERY_MINUTES per student and key, newest KEEP kept. They cover
 * KEEP hours of active play (days only for a child who plays about an hour a day).
 * Versions from before a reset (reason reset): always written, and never pruned by ordinary versions; only the newest
 * KEEP_RESETS of them are kept per student and key, so a pre-reset copy survives any amount of later play.
 */
class StudentProgressHistory extends Model
{
    public const KEEP = 10;

    /** Pre-reset versions kept per student and key (each reset needs the parent to type the child's name). */
    public const KEEP_RESETS = 10;

    public const EVERY_MINUTES = 60;

    /** Device settings and the "last lesson" pointer: no value in keeping old versions. */
    public const SKIP = ['bustan_last', 'en_rate', 'en_sfx', 'en_zay', 'abboud_coach_cfg', 'bustan_student_name'];

    public const UPDATED_AT = null;

    protected $table = 'student_progress_history';

    protected $fillable = ['student_id', 'key', 'value', 'client_updated_at', 'reason'];

    private static ?bool $available = null;

    protected function casts(): array
    {
        return ['client_updated_at' => 'integer'];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    /** Whether the history table exists. A yes is cached (process and 10 minutes in the cache store); a no is checked again next time. */
    public static function available(): bool
    {
        if (self::$available) {
            return true;
        }
        try {
            if (Cache::get('progress_history_table') === true) {
                return self::$available = true;
            }
        } catch (\Throwable) {
            // a cache store that is not ready must not stop a save
        }
        try {
            $has = Schema::hasTable((new static)->getTable());
        } catch (\Throwable) {
            $has = false;
        }
        if ($has) {
            try {
                Cache::put('progress_history_table', true, 600);
            } catch (\Throwable) {
            }
        }

        self::$available = $has ? true : null; // only a yes is remembered: the migration may run at any moment

        return $has;
    }

    /** Forget the per-process answer of available() (tests, and after a migration in a long-running process). */
    public static function forgetAvailability(): void
    {
        self::$available = null;
        try {
            Cache::forget('progress_history_table');
        } catch (\Throwable) {
        }
    }

    /**
     * Save the stored row as it is now, before it is overwritten, then keep only the newest KEEP ordinary versions and the newest
     * KEEP_RESETS reset versions of that key. Skipped when a version of this key was kept less than EVERY_MINUTES ago, unless $always (a reset).
     */
    public static function snapshot(StudentProgress $row, string $reason, bool $always = false): void
    {
        if (in_array($row->key, self::SKIP, true) || ! self::available()) {
            return;
        }
        try {
            // a savepoint inside the sync transaction: a failure here rolls back only the history write
            DB::transaction(function () use ($row, $reason, $always) {
                $q = static::where('student_id', $row->student_id)->where('key', $row->key);
                if (! $always) {
                    $last = (clone $q)->orderByDesc('id')->value('created_at');
                    if ($last && now()->subMinutes(self::EVERY_MINUTES)->lt($last)) {
                        return;
                    }
                }
                static::create([
                    'student_id' => $row->student_id, 'key' => $row->key, 'value' => $row->value,
                    'client_updated_at' => (int) $row->client_updated_at, 'reason' => $reason,
                ]);
                $old = array_merge(
                    (clone $q)->where('reason', '!=', 'reset')->orderByDesc('id')->pluck('id')->slice(self::KEEP)->all(),
                    (clone $q)->where('reason', 'reset')->orderByDesc('id')->pluck('id')->slice(self::KEEP_RESETS)->all(),
                );
                if ($old) {
                    static::whereIn('id', $old)->delete();
                }
            });
        } catch (\Throwable $e) {
            Log::warning('progress history not written: '.$e->getMessage(), ['student_id' => $row->student_id, 'key' => $row->key]);
        }
    }
}
