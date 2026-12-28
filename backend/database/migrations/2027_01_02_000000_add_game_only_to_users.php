<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: «قريتي» game-only family accounts (App\Support\Village). Such an account signs up free, with no trial and no payment;
 * its children play the village game, and Bustan's lessons stay closed until the family starts the normal trial or subscribes.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('users', 'game_only')) {
            Schema::table('users', function (Blueprint $t) {
                $t->boolean('game_only')->default(false);
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'game_only')) {
            Schema::table('users', function (Blueprint $t) {
                $t->dropColumn('game_only');
            });
        }
    }
};
