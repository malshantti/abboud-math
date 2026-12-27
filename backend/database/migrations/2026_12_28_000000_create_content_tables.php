<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: every lesson of the site, filled by «php artisan content:import». Nothing on the site reads these tables yet.
 *
 * - The lesson key (g4-math/U4L1) holds the site's own lesson id. Children's progress is saved under that id: it never changes.
 * - Lesson text is LONGTEXT, not JSON: MySQL reorders the keys of a JSON column, and a lesson must come back letter for letter.
 * - sort, title, part and book_page repeat what the site's files say and are refreshed by the import. visible and hidden
 *   belong to the admin: the import never touches them.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Ids are compared exactly (U1 is not u1). SQLite already does.
        $exact = fn ($column) => in_array(DB::getDriverName(), ['mysql', 'mariadb'], true) ? $column->charset('utf8mb4')->collation('utf8mb4_bin') : $column;

        if (! Schema::hasTable('content_subjects')) {
            Schema::create('content_subjects', function (Blueprint $t) use ($exact) {
                $exact($t->string('key', 24))->primary(); // g4-math
                $t->unsignedTinyInteger('grade');
                $t->string('subject', 16);
                $t->string('shape', 16); // how the subject's lessons are written: G1_COURSE|G3|UNITS|CURR|ENC
                $t->unsignedSmallInteger('sort');
                $t->boolean('visible')->default(true);
                $t->longText('data'); // the subject's own fields; units and lessons are references
                $t->timestamp('removed_at')->nullable(); // no longer in the site's files
                $t->timestamps();
            });
        }
        if (! Schema::hasTable('content_units')) {
            Schema::create('content_units', function (Blueprint $t) use ($exact) {
                $t->id();
                $exact($t->string('subject_key', 24));
                $exact($t->string('local_id', 80));
                $t->string('title', 300);
                $t->string('part', 120)->nullable();
                $t->unsignedInteger('sort');
                $t->boolean('hidden')->default(false);
                $t->longText('data')->nullable(); // the unit's own fields; lessons are references
                $t->timestamp('removed_at')->nullable();
                $t->timestamps();
                $t->unique(['subject_key', 'local_id']);
                $t->foreign('subject_key')->references('key')->on('content_subjects');
            });
        }
        if (! Schema::hasTable('content_lessons')) {
            Schema::create('content_lessons', function (Blueprint $t) use ($exact) {
                $exact($t->string('key', 120))->primary(); // g4-math/U4L1
                $exact($t->string('subject_key', 24));
                $t->foreignId('unit_id')->nullable()->constrained('content_units');
                $exact($t->string('local_id', 96));
                $t->string('kind', 16); // lesson|foundation|basic|section|unit
                $t->string('title', 300);
                $t->string('book_page', 24)->nullable();
                $t->unsignedInteger('sort');
                $t->boolean('hidden')->default(false);
                $t->unsignedBigInteger('site_version_id')->nullable(); // the version in the site's files
                $t->unsignedBigInteger('live_version_id')->nullable(); // the version children should see
                $t->unsignedBigInteger('draft_version_id')->nullable();
                $t->timestamp('removed_at')->nullable();
                $t->timestamps();
                $t->unique(['subject_key', 'local_id']);
                $t->index(['subject_key', 'sort']);
                $t->foreign('subject_key')->references('key')->on('content_subjects');
            });
        }
        if (! Schema::hasTable('content_versions')) {
            Schema::create('content_versions', function (Blueprint $t) use ($exact) {
                $t->id();
                $exact($t->string('lesson_key', 120));
                $t->unsignedInteger('no');
                $t->string('origin', 8); // site (from the site's files) | admin
                $t->string('state', 12); // draft|in_review|approved|published|archived
                $t->longText('payload'); // the lesson exactly as the site writes it
                $t->longText('attached')->nullable(); // its question bank, tasks, lab items, figures
                $t->char('payload_hash', 64);
                $t->string('review_hash', 80); // the hash the review registry gives this lesson
                $t->unsignedBigInteger('based_on')->nullable();
                $t->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
                $t->string('note', 600)->nullable();
                $t->timestamp('submitted_at')->nullable();
                $t->timestamp('published_at')->nullable();
                $t->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
                $t->timestamps();
                $t->unique(['lesson_key', 'no']);
                $t->foreign('lesson_key')->references('key')->on('content_lessons');
            });
        }
    }

    public function down(): void
    {
        // Intentionally empty: never drop data.
    }
};
