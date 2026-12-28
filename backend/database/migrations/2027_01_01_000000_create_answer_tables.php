<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: what children answer in the lessons (App\Support\Answers).
 *
 * answer_events holds every answer for 90 days. The other tables are the numbers made from it and stay. None of them has a
 * name in it, only the student's number, and all of a child's rows go when the child is deleted.
 */
return new class extends Migration
{
    public function up(): void
    {
        $exact = fn ($column) => in_array(DB::getDriverName(), ['mysql', 'mariadb'], true) ? $column->charset('utf8mb4')->collation('utf8mb4_bin') : $column;

        if (! Schema::hasTable('answer_questions')) {
            // The words of a question once, however many children answer it.
            Schema::create('answer_questions', function (Blueprint $t) use ($exact) {
                $t->char('id', 20)->primary(); // from the subject, lesson, words and choices
                $exact($t->string('subject_key', 24));
                $exact($t->string('lesson', 80));
                $t->string('title', 80)->nullable();
                $t->string('text', 200);
                $t->string('right_answer', 80)->nullable();
                $t->date('seen_on');
                $t->index('seen_on');
            });
        }
        if (! Schema::hasTable('answer_events')) {
            Schema::create('answer_events', function (Blueprint $t) use ($exact) {
                $t->id();
                $t->foreignId('student_id')->constrained('students')->cascadeOnDelete();
                $exact($t->string('client_id', 24)); // made on the device: a batch sent twice is counted once
                $t->string('kind', 8); // answer|open|finish
                $exact($t->string('subject_key', 24));
                $exact($t->string('lesson', 80));
                $t->char('question_id', 20)->nullable();
                $t->string('choice', 80)->nullable();
                $t->boolean('correct')->nullable();
                $t->unsignedTinyInteger('attempt')->nullable(); // 1: the first try at this question
                $t->unsignedInteger('ms')->nullable();
                $t->unsignedTinyInteger('score')->nullable(); // of a finished lesson
                $t->date('day'); // in Palestine
                $t->timestamp('at')->nullable();
                $t->unique(['student_id', 'client_id']);
                $t->index(['student_id', 'day']);
                $t->index('day');
            });
        }
        if (! Schema::hasTable('stat_question_day')) {
            Schema::create('stat_question_day', function (Blueprint $t) {
                $t->date('day');
                $t->char('question_id', 20);
                $t->unsignedInteger('answers');
                $t->unsignedInteger('firsts'); // first tries
                $t->unsignedInteger('first_ok');
                $t->string('top_wrong', 80)->nullable();
                $t->unsignedInteger('top_wrong_n')->default(0);
                $t->primary(['day', 'question_id']);
                $t->index('question_id');
            });
        }
        if (! Schema::hasTable('stat_lesson_day')) {
            Schema::create('stat_lesson_day', function (Blueprint $t) use ($exact) {
                $t->date('day');
                $exact($t->string('subject_key', 24));
                $exact($t->string('lesson', 80));
                $t->unsignedInteger('students');
                $t->unsignedInteger('opens'); // students who opened it
                $t->unsignedInteger('finishes'); // students who finished it
                $t->unsignedInteger('answers');
                $t->unsignedInteger('firsts');
                $t->unsignedInteger('first_ok');
                $t->unsignedBigInteger('ms');
                $t->primary(['day', 'subject_key', 'lesson']);
            });
        }
        if (! Schema::hasTable('stat_student_day')) {
            Schema::create('stat_student_day', function (Blueprint $t) {
                $t->date('day');
                $t->foreignId('student_id')->constrained('students')->cascadeOnDelete();
                $t->unsignedInteger('answers');
                $t->unsignedInteger('firsts');
                $t->unsignedInteger('first_ok');
                $t->unsignedInteger('finishes');
                $t->unsignedBigInteger('ms');
                $t->primary(['student_id', 'day']);
                $t->index('day');
            });
        }
        if (! Schema::hasTable('student_skills')) {
            // One lesson is one skill. Kept up to date with every batch, so a teacher sees today's work today.
            Schema::create('student_skills', function (Blueprint $t) use ($exact) {
                $t->foreignId('student_id')->constrained('students')->cascadeOnDelete();
                $exact($t->string('subject_key', 24));
                $exact($t->string('lesson', 80));
                $t->unsignedInteger('answers')->default(0);
                $t->unsignedInteger('firsts')->default(0);
                $t->unsignedInteger('first_ok')->default(0);
                $t->string('recent', 10)->default(''); // the last ten first tries, 1 right and 0 wrong, newest last
                $t->unsignedTinyInteger('level')->default(0); // Answers::LEVELS
                $t->timestamp('last_at')->nullable();
                $t->primary(['student_id', 'subject_key', 'lesson']);
            });
        }
    }

    public function down(): void
    {
        // Intentionally empty: never drop data.
    }
};
