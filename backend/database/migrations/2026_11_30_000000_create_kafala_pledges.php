<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: «بستان الكفلاء» pledges (a gifted learning subscription or platform support).
 * Contact fields are private (admin only). No card or bank data is ever stored here.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('kafala_pledges')) {
            return;
        }
        Schema::create('kafala_pledges', function (Blueprint $t) {
            $t->id();
            $t->string('code', 12)->unique();
            $t->string('type', 16)->default('student'); // student|platform
            $t->string('tier', 32)->nullable();
            $t->unsignedInteger('amount')->default(0);
            $t->string('currency', 16)->default('');
            $t->string('display_name', 80)->nullable();
            $t->boolean('anonymous')->default(false);
            $t->string('country', 2)->nullable();
            $t->string('contact_phone', 24)->nullable();
            $t->string('contact_email', 190)->nullable();
            $t->string('dedication_type', 8)->default('none'); // none|memory|gift
            $t->string('dedication_name', 80)->nullable();
            $t->string('message', 400)->nullable();
            $t->boolean('consent_public')->default(false);
            $t->string('status', 12)->default('pending'); // pending|confirmed|rejected
            $t->string('message_status', 12)->default('pending'); // pending|approved|hidden
            $t->timestamp('confirmed_at')->nullable();
            $t->unsignedInteger('seats')->default(0);
            // Private certificate link /kafala/?c=<token>, issued only when the payment is confirmed.
            $t->string('cert_token', 40)->nullable()->unique();
            $t->timestamps();
            $t->index(['status', 'confirmed_at']);
        });
    }

    public function down(): void
    {
        // Intentionally empty: never drop data.
    }
};
