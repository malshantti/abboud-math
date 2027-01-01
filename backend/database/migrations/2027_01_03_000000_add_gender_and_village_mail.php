<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only.
 * - students.gender: 'b' (boy) or 'g' (girl), optional. «قريتي» uses it to speak to a boy as a boy; nothing else reads it. Empty means girl-worded text, as before.
 * - users.village_weekly: the weekly «قريتي» learning email to the family (App\Console\Commands\VillageWeeklyReport). On by default,
 *   sent only while the admin setting village_weekly_enabled is on; the family turns it off from the account page or the email's own link.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('students', 'gender')) {
            Schema::table('students', function (Blueprint $t) {
                $t->string('gender', 1)->nullable();
            });
        }
        if (! Schema::hasColumn('users', 'village_weekly')) {
            Schema::table('users', function (Blueprint $t) {
                $t->boolean('village_weekly')->default(true);
                $t->timestamp('village_weekly_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('students', 'gender')) {
            Schema::table('students', function (Blueprint $t) {
                $t->dropColumn('gender');
            });
        }
        if (Schema::hasColumn('users', 'village_weekly')) {
            Schema::table('users', function (Blueprint $t) {
                $t->dropColumn(['village_weekly', 'village_weekly_at']);
            });
        }
    }
};
