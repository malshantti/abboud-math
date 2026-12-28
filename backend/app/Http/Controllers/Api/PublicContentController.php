<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ContentPublication;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/**
 * What published.js asks for on the grade 6 and 8 subject pages. The builder that filled content_publications is gone
 * (the site's lessons are edited in LiveContentController), so this answers from what the table still holds.
 */
class PublicContentController extends Controller
{
    public const CACHE = 'public-content-v1';

    public function __invoke(Request $request): JsonResponse
    {
        $input = $request->validate(['grade' => ['required', 'integer', 'in:6,8'], 'subject' => ['required', 'string', 'in:math,arabic,english,science']]);

        return response()->json(self::forSubject((int) $input['grade'], $input['subject']))->header('Cache-Control', 'public, max-age=60');
    }

    /** المحتوى المنشور لصف ومادة: للموقع العام (دون مفتاح المعلّم الخاص إلا ما يلزم للتصحيح في المتصفح). */
    public static function forSubject(int $grade, string $subject): array
    {
        $all = Cache::remember(self::CACHE, 300, fn () => ContentPublication::where('active', true)->orderBy('document_id')
            ->get(['id', 'document_id', 'kind', 'version', 'title', 'payload', 'scope', 'updated_at'])->toArray());
        $items = [];
        $quizzes = [];
        $stamp = [];
        foreach ($all as $pub) {
            $in = false;
            foreach ($pub['scope'] as [$g, $s]) {
                $in = $in || ($g === $grade && $s === $subject);
            }
            if (! $in) {
                continue;
            }
            $stamp[] = $pub['id'].':'.$pub['version'];
            if ($pub['kind'] === 'quiz') {
                $quizzes[] = ['id' => 'q'.$pub['document_id'], 'title' => $pub['payload']['metadata']['title'] ?: $pub['title'], 'durationMinutes' => $pub['payload']['metadata']['durationMinutes'] ?? null, 'questions' => $pub['payload']['questions']];
            } else {
                foreach ($pub['payload']['items'] as $item) {
                    if ($item['grade'] === $grade && $item['subject'] === $subject) {
                        $items[] = ['doc' => $pub['document_id']] + $item;
                    }
                }
            }
        }
        usort($items, fn ($a, $b) => [$a['term'], $a['order']] <=> [$b['term'], $b['order']]);

        return ['v' => substr(sha1(implode(',', $stamp)), 0, 12), 'items' => $items, 'quizzes' => $quizzes];
    }
}
