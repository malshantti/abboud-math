<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: who reviews which subject, and what was said about each lesson (App\Support\Reviews).
 *
 * review_events is only ever added to. An event keeps the name of the person as it was then and has no link that a deleted
 * account or lesson would change. Results of automatic checks are kept in a track of their own and are never an approval.
 */
return new class extends Migration
{
    public function up(): void
    {
        $exact = fn ($column) => in_array(DB::getDriverName(), ['mysql', 'mariadb'], true) ? $column->charset('utf8mb4')->collation('utf8mb4_bin') : $column;

        if (! Schema::hasTable('reviewer_assignments')) {
            Schema::create('reviewer_assignments', function (Blueprint $t) use ($exact) {
                $t->id();
                $t->foreignId('user_id')->constrained('users')->cascadeOnDelete();
                $exact($t->string('subject_key', 24)); // g4-math
                $t->unsignedBigInteger('assigned_by')->nullable();
                $t->timestamp('revoked_at')->nullable();
                $t->timestamps();
                $t->index(['user_id', 'revoked_at']);
            });
        }
        if (! Schema::hasTable('review_events')) {
            Schema::create('review_events', function (Blueprint $t) use ($exact) {
                $t->id();
                $exact($t->string('lesson_key', 120));
                $exact($t->string('subject_key', 24));
                $t->unsignedBigInteger('version_id')->nullable();
                $t->char('payload_hash', 64)->nullable(); // the words of the lesson that was looked at
                $t->string('review_hash', 80); // the same with the site's question generators of the lesson
                $t->string('track', 8); // human|auto
                $t->string('status', 16); // human: approved|changes. auto: ai_reviewed|ai_flagged
                $t->unsignedBigInteger('actor_id')->nullable();
                $t->string('actor_name', 120);
                $t->string('actor_role', 12); // reviewer|admin|auto
                $t->text('checks')->nullable(); // what was confirmed (JSON)
                $t->text('note')->nullable();
                $t->string('severity', 8)->nullable();
                $exact($t->string('source', 160)->nullable()); // the id of an automatic record: it is imported once
                $t->timestamp('created_at')->nullable();
                $t->unique('source');
                $t->index(['subject_key', 'track']);
                $t->index('lesson_key');
            });
        }
        if (! Schema::hasTable('review_comments')) {
            Schema::create('review_comments', function (Blueprint $t) use ($exact) {
                $t->id();
                $t->foreignId('event_id')->constrained('review_events');
                $exact($t->string('lesson_key', 120));
                $exact($t->string('at', 160))->nullable(); // where in the lesson (LessonReading.php); null: the whole lesson
                $t->string('place', 200); // the same in words, as it was then
                $t->string('verdict', 8); // fix|wrong
                $t->text('body');
                $t->unsignedBigInteger('resolved_by')->nullable();
                $t->timestamp('resolved_at')->nullable();
                $t->timestamps();
                $t->index(['lesson_key', 'resolved_at']);
            });
        }
        // One-time links for a new reviewer to choose a password. Apart from the password reset links, which last an hour.
        if (! Schema::hasTable('invite_tokens')) {
            Schema::create('invite_tokens', function (Blueprint $t) {
                $t->string('email')->primary();
                $t->string('token');
                $t->timestamp('created_at')->nullable();
            });
        }
    }

    public function down(): void
    {
        // Intentionally empty: never drop data.
    }
};
