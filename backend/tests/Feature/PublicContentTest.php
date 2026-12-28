<?php

namespace Tests\Feature;

use App\Models\ContentPublication;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** published.js on the grade 6 and 8 subject pages still asks for this address, so it keeps answering after the builder is gone. */
class PublicContentTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_answers_from_what_the_table_holds(): void
    {
        $this->getJson('/api/public/content?grade=6&subject=math')->assertOk()->assertJsonCount(0, 'items')->assertJsonCount(0, 'quizzes');
        $this->getJson('/api/public/content?grade=7&subject=math')->assertStatus(422);

        $doc = DB::table('authoring_documents')->insertGetId(['kind' => 'content', 'title' => 'حزمة', 'document' => '{}', 'counts' => '{}', 'revision' => 1, 'created_at' => now(), 'updated_at' => now()]);
        $item = ['id' => 'lesson-one', 'type' => 'lesson', 'grade' => 6, 'subject' => 'math', 'term' => 1, 'title' => 'درس منشور', 'order' => 1];
        ContentPublication::create(['document_id' => $doc, 'kind' => 'content', 'version' => 1, 'revision' => 1, 'title' => 'حزمة', 'payload' => ['items' => [$item]], 'scope' => [[6, 'math']], 'active' => true, 'published_by' => User::factory()->create()->id]);
        cache()->flush();
        $this->getJson('/api/public/content?grade=6&subject=math')->assertOk()->assertJsonPath('items.0.title', 'درس منشور');
        $this->getJson('/api/public/content?grade=8&subject=math')->assertOk()->assertJsonCount(0, 'items');
    }
}
