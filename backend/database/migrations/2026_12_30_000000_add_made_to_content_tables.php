<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: units and lessons that were added in the admin panel and are not in the site's files (MadeLessons.php).
 * The import of the site's lessons does not see them.
 */
return new class extends Migration
{
    public function up(): void
    {
        foreach (['content_units', 'content_lessons'] as $table) {
            if (! Schema::hasColumn($table, 'made')) {
                Schema::table($table, fn (Blueprint $t) => $t->boolean('made')->default(false));
            }
        }
    }

    public function down(): void
    {
        // Intentionally empty: never drop data.
    }
};
