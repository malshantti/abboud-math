<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: link a confirmed Kafala pledge to the children it funds.
 * One pledge funds N seats (one full month per seat); each allocation creates an active
 * Subscription (gateway «kafala») and increments allocated_seats. Existing pledges keep
 * NULL links — no backfill: nobody was allocated before this flow existed.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('kafala_pledges', 'student_id')) {
            Schema::table('kafala_pledges', function (Blueprint $t) {
                $t->foreignId('student_id')->nullable()->after('seats')->constrained()->nullOnDelete();
                $t->foreignId('user_id')->nullable()->after('student_id')->constrained()->nullOnDelete();
                $t->foreignId('subscription_id')->nullable()->after('user_id')->constrained()->nullOnDelete();
                $t->timestamp('allocated_at')->nullable()->after('subscription_id');
                $t->unsignedInteger('allocated_seats')->default(0)->after('allocated_at');
            });
        }
    }

    public function down(): void
    {
        // Intentionally empty: never drop data. Dropping these columns would destroy
        // the allocation links; remove them manually if this flow is ever retired.
    }
};
