<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** The same automatic error, once, with how often and on how many devices it happened. */
class ErrorGroup extends Model
{
    public const KINDS = ['open' => 'درس لا يفتح', 'js' => 'خطأ في الصفحة', 'asset' => 'ملف لم يُحمّل', 'save' => 'حفظ لم ينجح', 'api' => 'اتصال بالخادم', 'php' => 'خطأ في الخادم'];

    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['first_seen' => 'datetime', 'last_seen' => 'datetime', 'resolved_at' => 'datetime'];
    }

    public function events(): HasMany
    {
        return $this->hasMany(ErrorEvent::class);
    }
}
