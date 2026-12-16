<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One earlier version of a student_progress value, kept so support can restore it (last KEEP per student and key). */
class StudentProgressHistory extends Model
{
    public const KEEP = 10;

    public const UPDATED_AT = null;

    protected $table = 'student_progress_history';

    protected $fillable = ['student_id', 'key', 'value', 'client_updated_at', 'reason'];

    protected function casts(): array
    {
        return ['client_updated_at' => 'integer'];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    /** Save the stored row as it is now, before it is overwritten, then keep only the newest KEEP versions of that key. */
    public static function snapshot(StudentProgress $row, string $reason): void
    {
        static::create([
            'student_id' => $row->student_id, 'key' => $row->key, 'value' => $row->value,
            'client_updated_at' => (int) $row->client_updated_at, 'reason' => $reason,
        ]);
        $old = static::where('student_id', $row->student_id)->where('key', $row->key)
            ->orderByDesc('id')->pluck('id')->slice(self::KEEP)->all();
        if ($old) {
            static::whereIn('id', $old)->delete();
        }
    }
}
