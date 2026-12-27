<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Additive only: what the admin published for a subject, one row per release, so that any of them can be put back.
 * content_subjects.arrange holds the order the admin chose, as ids; null means the order of the site's files.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('content_subjects', 'arrange')) {
            Schema::table('content_subjects', fn (Blueprint $t) => $t->longText('arrange')->nullable());
        }
        if (! Schema::hasTable('content_releases')) {
            Schema::create('content_releases', function (Blueprint $t) {
                $t->id();
                $t->string('subject_key', 24)->index();
                $t->unsignedInteger('no');
                $t->longText('manifest'); // what is hidden, the order, and the lesson versions that are not the site's
                $t->longText('body'); // the published file, byte for byte
                $t->char('file_hash', 64);
                $t->string('note', 300);
                $t->boolean('active')->default(false);
                $t->timestamp('activated_at')->nullable();
                $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $t->timestamps();
                $t->unique(['subject_key', 'no']);
            });
        }
    }

    public function down(): void
    {
        // Intentionally empty: never drop data.
    }
};
