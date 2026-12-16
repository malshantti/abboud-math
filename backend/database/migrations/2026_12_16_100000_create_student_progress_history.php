<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * New table only: earlier versions of a student's progress value (the last 10 per student and key, at most one an hour, plus the
 * copy from before each reset, kept apart: the last 10 resets), written by the sync API just before a stored value is replaced or merged. Support can restore a lost value
 * from here without the daily DB dump. The sync API works without this table (history is skipped), but run the migration
 * before or together with deploying the code so history is kept from the start.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('student_progress_history')) {
            return;
        }
        Schema::create('student_progress_history', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->string('key', 60);
            $table->longText('value')->nullable();
            $table->unsignedBigInteger('client_updated_at')->default(0);
            $table->string('reason', 12)->default('replace'); // replace (newer value won) | merge (two devices combined) | reset (before a parent's reset)
            $table->timestamp('created_at')->nullable();
            $table->index(['student_id', 'key', 'id']);
        });
    }

    /** Reversible: the table only holds backup copies of values that are still in student_progress. */
    public function down(): void
    {
        Schema::dropIfExists('student_progress_history');
    }
};
