<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * One «بستان الكفلاء» pledge: a gifted learning subscription (student) or platform support.
 * contact_phone / contact_email are private: never returned by any public endpoint.
 */
class KafalaPledge extends Model
{
    protected $table = 'kafala_pledges';

    protected $fillable = [
        'code', 'type', 'tier', 'amount', 'currency', 'display_name', 'anonymous', 'country', 'contact_phone', 'contact_email',
        'dedication_type', 'dedication_name', 'message', 'consent_public', 'status', 'message_status', 'confirmed_at', 'seats',
    ];

    protected $hidden = ['contact_phone', 'contact_email', 'cert_token'];

    protected function casts(): array
    {
        return ['anonymous' => 'boolean', 'consent_public' => 'boolean', 'confirmed_at' => 'datetime', 'amount' => 'integer', 'seats' => 'integer'];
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
}
