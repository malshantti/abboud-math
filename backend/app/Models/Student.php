<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Student extends Model
{
    protected $fillable = ['name', 'grade', 'gender', 'avatar', 'local_id'];

    protected $hidden = ['pin_salt', 'pin_hash', 'report_token', 'pin_enc'];

    protected static function booted(): void
    {
        // Name, grade, owner or deletion can change which students the dashboard audit flags.
        static::saved(function (Student $s) {
            if ($s->wasRecentlyCreated || $s->wasChanged(['name', 'grade', 'user_id', 'local_id'])) {
                \App\Support\StudentAudit::forget();
            }
        });
        static::deleted(fn () => \App\Support\StudentAudit::forget());
    }

    /** Same lightweight format the site uses (profiles.js hash()): sha256 of «bustan:salt:pin». */
    public function setPin(?string $pin): void
    {
        if ($pin === null || $pin === '') {
            return;
        }
        $salt = bin2hex(random_bytes(8));
        $this->forceFill(['pin_salt' => $salt, 'pin_hash' => 'sha256:'.hash('sha256', 'bustan:'.$salt.':'.$pin)]);
    }

    public function checkPin(string $pin): bool
    {
        return $this->pin_hash && $this->pin_salt && hash_equals((string) $this->pin_hash, 'sha256:'.hash('sha256', 'bustan:'.$this->pin_salt.':'.$pin));
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(SchoolSection::class, 'school_section_id');
    }

    public function hasPin(): bool
    {
        return (bool) $this->pin_hash;
    }

    /** Subjects of the student's grade that the account can open now (trial/open: all of the grade). */
    public function subjectsFor(array $access): array
    {
        $out = [];
        if (! $this->grade || empty($access['access'])) {
            return $out;
        }
        foreach (Setting::catalog() as $code => [$g, $name]) {
            if ((int) $g === (int) $this->grade && ($access['subjects'] === null || in_array($code, $access['subjects'], true))) {
                $out[] = ['code' => $code, 'name' => $name];
            }
        }

        return $out;
    }

    protected function casts(): array
    {
        return ['grade' => 'integer', 'last_synced_at' => 'datetime', 'pin_locked_until' => 'datetime', 'school_seen_at' => 'datetime', 'archived_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function classrooms(): \Illuminate\Database\Eloquent\Relations\BelongsToMany
    {
        return $this->belongsToMany(Classroom::class, 'classroom_student')->withPivot('joined_at');
    }

    /** Privacy: admins see every student, teachers only students in their own classes, nobody else any. */
    public function scopeVisibleTo($q, User $u)
    {
        if ($u->isAdminRole()) {
            return $q;
        }
        if ($u->role !== 'teacher') {
            return $q->whereRaw('1 = 0');
        }

        return $q->whereHas('classrooms.teachers', fn ($t) => $t->whereKey($u->id));
    }

    public function isVisibleTo(User $u): bool
    {
        return static::query()->visibleTo($u)->whereKey($this->id)->exists();
    }

    public function progress(): HasMany
    {
        return $this->hasMany(StudentProgress::class);
    }

    /** Earlier versions of progress values (newest last 10 per key), written by the sync API before an overwrite. */
    public function progressHistory(): HasMany
    {
        return $this->hasMany(StudentProgressHistory::class);
    }

    public function toApi(?array $access = null): array
    {
        $out = ['id' => $this->id, 'name' => $this->name, 'grade' => $this->grade, 'grade_name' => $this->grade ? \App\Support\Ar::grade($this->grade) : null, 'gender' => in_array($this->gender, ['b', 'g'], true) ? $this->gender : null, 'avatar' => $this->avatar, 'local_id' => $this->local_id,
            // P1: never send the PIN hash/salt to the browser — only that a PIN exists + an opaque version (changes when the PIN changes).
            'pin' => $this->pin_hash ? ['set' => true, 'v' => substr(hash_hmac('sha256', (string) $this->pin_hash, (string) config('app.key')), 0, 12)] : null,
            'streak' => $this->currentStreak(), 'streak_best' => (int) ($this->streak_best ?? 0)];
        if ($access !== null) {
            $out['subjects'] = $this->subjectsFor($access);
        }

        return $out;
    }

    private static function today(): \Illuminate\Support\Carbon
    {
        return now()->setTimezone(config('app.display_timezone', 'Asia/Gaza'))->startOfDay();
    }

    /** Days in a row (Gaza time) with saved learning; 0 once a whole day is missed. */
    public function currentStreak(): int
    {
        if (! $this->streak_last) {
            return 0;
        }
        $last = \Illuminate\Support\Carbon::parse($this->streak_last, config('app.display_timezone', 'Asia/Gaza'))->startOfDay();

        return $last->diffInDays(self::today()) <= 1 ? (int) $this->streak_days : 0;
    }

    /** Called when the child saves learning progress. Counts each day once. Caller saves. */
    public function touchStreak(): void
    {
        $today = self::today();
        $last = $this->streak_last ? \Illuminate\Support\Carbon::parse($this->streak_last, config('app.display_timezone', 'Asia/Gaza'))->startOfDay() : null;
        if ($last && $last->equalTo($today)) {
            return;
        }
        $this->streak_days = $last && (int) $last->diffInDays($today) === 1 ? (int) $this->streak_days + 1 : 1;
        $this->streak_best = max((int) ($this->streak_best ?? 0), (int) $this->streak_days);
        $this->streak_last = $today->toDateString();
    }
}
