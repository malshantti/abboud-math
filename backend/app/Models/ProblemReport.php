<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** What a child, parent or teacher reported from a page of the site. Never holds a name. */
class ProblemReport extends Model
{
    public const CATEGORIES = ['answer' => 'السؤال أو الجواب خطأ', 'typo' => 'خطأ في الكتابة', 'media' => 'الصوت أو الصورة', 'broken' => 'الصفحة لا تعمل', 'other' => 'شيء آخر'];

    public const SOURCES = ['child' => 'من طفل', 'parent' => 'من ولي أمر', 'teacher' => 'من معلّم', 'visitor' => 'من زائر'];

    public const STATUSES = ['new' => 'جديد', 'in_progress' => 'قيد العمل', 'fixed' => 'أُصلح', 'not_a_bug' => 'ليس خطأ'];

    public const OPEN = ['new', 'in_progress'];

    protected $guarded = [];

    protected function casts(): array
    {
        return ['state' => 'array', 'resolved_at' => 'datetime'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
