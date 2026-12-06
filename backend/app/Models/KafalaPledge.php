<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One «بستان الكفلاء» pledge: a gifted learning subscription (student) or platform support.
 * contact_phone / contact_email are private: never returned by any public endpoint.
 * Allocation: a confirmed student-type pledge funds «seats» months (one per seat). Each seat
 * allocated creates an active Subscription (gateway «kafala») for one child; student_id /
 * user_id / subscription_id always point at the LAST allocation only — the full history
 * lives in the subscriptions table (gateway «kafala», note «كفالة <code>») and the activity log.
 */
class KafalaPledge extends Model
{
    protected $table = 'kafala_pledges';

    protected $fillable = [
        'code', 'type', 'tier', 'amount', 'currency', 'display_name', 'anonymous', 'country', 'contact_phone', 'contact_email',
        'dedication_type', 'dedication_name', 'message', 'consent_public', 'status', 'message_status', 'confirmed_at', 'seats',
        'student_id', 'user_id', 'subscription_id', 'allocated_at', 'allocated_seats',
    ];

    protected $hidden = ['contact_phone', 'contact_email', 'cert_token'];

    protected function casts(): array
    {
        return ['anonymous' => 'boolean', 'consent_public' => 'boolean', 'confirmed_at' => 'datetime', 'amount' => 'integer', 'seats' => 'integer',
            'allocated_at' => 'datetime', 'allocated_seats' => 'integer'];
    }

    public const STATUS = ['pending' => 'بانتظار تأكيد الدفع', 'confirmed' => 'مؤكّدة', 'rejected' => 'مرفوضة'];

    public const MESSAGE_STATUS = ['pending' => 'بانتظار المراجعة', 'approved' => 'معتمدة', 'hidden' => 'مخفية'];

    public const TYPES = ['student' => 'اكفل طالبًا', 'platform' => 'ادعم المنصة'];

    public const DEDICATIONS = ['none' => '', 'memory' => 'عن روح', 'gift' => 'هدية لـ'];

    /** Name shown in public (wall, certificate): only with consent and when not anonymous. */
    public function publicName(): string
    {
        return ! $this->anonymous && $this->consent_public && trim((string) $this->display_name) !== '' ? (string) $this->display_name : 'فاعل خير';
    }

    public function statusLabel(): string
    {
        return self::STATUS[$this->status] ?? $this->status;
    }

    /** Child of the last allocation (null until the first seat is allocated). */
    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    /** Parent account of the last allocation. */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Subscription created by the last allocation. */
    public function subscription(): BelongsTo
    {
        return $this->belongsTo(Subscription::class);
    }

    /** Seats still free on this pledge; 0 for platform support (it has no seats). */
    public function unallocatedSeats(): int
    {
        return $this->type === 'student' ? max(0, (int) $this->seats - (int) $this->allocated_seats) : 0;
    }
}
