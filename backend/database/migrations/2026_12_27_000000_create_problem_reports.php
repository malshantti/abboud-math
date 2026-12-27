<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: «البلاغات». What people report (problem_reports), and automatic errors grouped by fingerprint
 * (error_groups) with their latest occurrences (error_events). No names: a report keeps account ids only, so
 * deleting an account or a child deletes its reports.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('problem_reports')) {
            Schema::create('problem_reports', function (Blueprint $t) {
                $t->id();
                $t->string('client_id', 40)->unique(); // made on the device: a report sent twice (offline queue) is stored once
                $t->string('source', 12); // child|parent|teacher|visitor
                $t->string('category', 16);
                $t->string('body', 600)->nullable();
                $t->string('subject', 16)->nullable();
                $t->string('lesson', 80)->nullable();
                $t->string('lesson_title', 160)->nullable();
                $t->string('question', 80)->nullable();
                $t->string('page', 200)->nullable();
                $t->string('app_version', 40)->nullable();
                $t->string('device', 20)->nullable();
                $t->string('browser', 24)->nullable();
                $t->string('viewport', 12)->nullable();
                $t->json('state')->nullable();
                $t->string('image', 40)->nullable();
                $t->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
                $t->foreignId('student_id')->nullable()->constrained()->cascadeOnDelete();
                $t->string('status', 16)->default('new');
                $t->string('note', 600)->nullable(); // for the admin only
                $t->timestamp('resolved_at')->nullable();
                $t->timestamps();
                $t->index(['status', 'created_at']);
                $t->index(['subject', 'lesson']);
                $t->index('created_at');
            });
        }
        if (! Schema::hasTable('error_groups')) {
            Schema::create('error_groups', function (Blueprint $t) {
                $t->id();
                $t->char('fingerprint', 40)->unique();
                $t->string('kind', 8); // js|asset|save|api|open|php
                $t->string('message', 300);
                $t->text('stack')->nullable();
                $t->string('subject', 16)->nullable(); // the latest place it was seen
                $t->string('lesson', 80)->nullable();
                $t->string('page', 200)->nullable();
                $t->string('app_version', 40)->nullable();
                $t->unsignedInteger('hits')->default(0);
                $t->unsignedInteger('devices')->default(0);
                $t->string('status', 16)->default('new');
                $t->string('fixed_version', 40)->nullable();
                $t->timestamp('resolved_at')->nullable();
                $t->timestamp('first_seen')->nullable();
                $t->timestamp('last_seen')->nullable();
                $t->index(['status', 'last_seen']);
            });
        }
        if (! Schema::hasTable('error_events')) {
            Schema::create('error_events', function (Blueprint $t) {
                $t->id();
                $t->foreignId('error_group_id')->constrained()->cascadeOnDelete();
                $t->char('device_hash', 16); // one-way, only to count devices
                $t->string('subject', 16)->nullable();
                $t->string('lesson', 80)->nullable();
                $t->string('page', 200)->nullable();
                $t->string('app_version', 40)->nullable();
                $t->string('device', 20)->nullable();
                $t->string('browser', 24)->nullable();
                $t->timestamp('created_at')->nullable();
                $t->index(['error_group_id', 'device_hash', 'created_at']);
                $t->index('created_at');
            });
        }
    }

    public function down(): void
    {
        // Intentionally empty: never drop data.
    }
};
