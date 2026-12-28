<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SchoolHomework extends Model
{
    protected $table = 'school_homework';

    protected $fillable = ['school_id', 'school_section_id', 'teacher_id', 'subject', 'title', 'items', 'due_at', 'is_test', 'student_ids', 'practice'];

    protected function casts(): array
    {
        return ['items' => 'array', 'due_at' => 'datetime', 'is_test' => 'boolean', 'student_ids' => 'array', 'practice' => 'boolean'];
    }

    /** Is this homework for that student? */
    public function isFor(int $student): bool
    {
        return $this->student_ids === null || in_array($student, $this->student_ids, true);
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(SchoolSection::class, 'school_section_id');
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }
}
