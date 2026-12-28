<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Phase 11 part 2: a short practice is homework of one lesson, for the students who have not learned it yet.
 * They finished that lesson once already, so what counts is finishing it again after the practice was given: school_homework_done.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('school_homework', 'student_ids')) {
            Schema::table('school_homework', function (Blueprint $t) {
                $t->json('student_ids')->nullable(); // null: the whole section
                $t->boolean('practice')->default(false);
            });
        }
        if (! Schema::hasTable('school_homework_done')) {
            Schema::create('school_homework_done', function (Blueprint $t) {
                $t->foreignId('school_homework_id')->constrained('school_homework')->cascadeOnDelete();
                $t->foreignId('student_id')->constrained('students')->cascadeOnDelete();
                $t->unsignedTinyInteger('score')->nullable(); // the best one
                $t->timestamp('done_at')->nullable(); // the first time
                $t->primary(['school_homework_id', 'student_id']);
            });
        }
    }

    public function down(): void
    {
        // Intentionally empty: never drop data.
    }
};
