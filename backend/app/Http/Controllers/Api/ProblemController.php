<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ErrorGroup;
use App\Models\ProblemReport;
use App\Models\User;
use App\Support\InApp;
use App\Support\Problems;
use App\Support\Scrub;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

/** Public, no account needed: «أبلغ عن مشكلة» and the automatic errors of the static site. */
class ProblemController extends Controller
{
    /** What the page may attach about the open question. Anything else is dropped. */
    private const STATE = ['q' => 300, 'options' => 300, 'choice' => 200, 'answer' => 200, 'step' => 60, 'mode' => 40, 'engine' => 40, 'theme' => 20, 'offline' => 20];

    /** POST /api/report — one report, with an optional screenshot (multipart). */
    public function report(Request $request): JsonResponse
    {
        if (! self::sameSite($request)) {
            return response()->json(['message' => 'تعذّر إرسال البلاغ.'], 403);
        }
        // Honeypot: a hidden «website» field people never see. The robot is told it worked.
        if (trim((string) (is_scalar($w = $request->input('website', '')) ? $w : 'x')) !== '' || InApp::isBot($request->userAgent())) {
            return response()->json(['ok' => true, 'image' => false], 201);
        }
        $v = Validator::make($request->all(), [
            'id' => ['required', 'string', 'regex:/^[A-Za-z0-9\-]{16,40}$/'],
            'category' => ['required', Rule::in(array_keys(ProblemReport::CATEGORIES))],
        ], ['category.*' => 'اختر نوع المشكلة.', 'id.*' => 'حدّث الصفحة وحاول مرة أخرى.']);
        if ($v->fails()) {
            return response()->json(['message' => $v->errors()->first()], 422);
        }
        $user = $request->user();
        $names = Scrub::names($user);
        $state = $request->input('state');
        $state = is_string($state) ? json_decode($state, true) : $state;
        $clean = [];
        foreach (self::STATE as $k => $max) {
            if (is_array($state) && isset($state[$k]) && ($t = Scrub::text($state[$k], $max, $names)) !== null) {
                $clean[$k] = $t;
            }
        }
        $title = Scrub::text($request->input('title'), 160, $names);
        if ($title !== null && preg_match('/^(أهلًا|أهلاً|أهلا|مرحبًا|مرحبا)(?!\p{L})/u', $title)) {
            $title = null; // the greeting of the home page carries the child's name; it is not a lesson title
        }
        $ua = $request->userAgent();
        $r = ProblemReport::firstOrCreate(['client_id' => $request->input('id')], [
            'source' => self::source($user, $request->input('from')), 'category' => $request->input('category'), 'status' => 'new',
            'body' => Scrub::text($request->input('body'), 600, $names), 'subject' => Scrub::subject($request->input('subject')),
            'lesson' => Scrub::code($request->input('lesson')), 'lesson_title' => $title, 'question' => Scrub::code($request->input('question')),
            'page' => Scrub::page($request->input('page')), 'app_version' => Scrub::code($request->input('version'), 40),
            'device' => Problems::device($ua), 'browser' => Problems::browser($ua),
            'viewport' => is_string($vp = $request->input('viewport')) && preg_match('/^\d{2,5}x\d{2,5}$/', $vp) ? $vp : null,
            'state' => $clean ?: null, 'user_id' => $user?->id,
            'student_id' => $user && is_numeric($request->input('student')) ? $user->students()->whereKey((int) $request->input('student'))->value('id') : null,
        ]);
        // The report is already safe here: a bad picture never loses it.
        $image = false;
        if ($r->wasRecentlyCreated && ($f = $request->file('image')) instanceof \Illuminate\Http\UploadedFile) {
            $image = (bool) rescue(fn () => Problems::storeImage($r, $f), false);
        }

        return response()->json(['ok' => true, 'image' => $image], $r->wasRecentlyCreated ? 201 : 200);
    }

    /** POST /api/err — a small batch of automatic errors ({v, items: [{k, m, s, subject, lesson, page}]}). Always 204. */
    public function errors(Request $request): Response
    {
        try {
            $raw = $request->getContent();
            $d = strlen($raw) <= 40000 && self::sameSite($request) && ! InApp::isBot($request->userAgent()) ? json_decode($raw, true) : null;
            $hash = Problems::deviceHash($request);
            foreach (array_slice(is_array($d['items'] ?? null) ? $d['items'] : [], 0, 10) as $i) {
                $k = is_array($i) ? ($i['k'] ?? null) : null;
                if (is_string($k) && $k !== 'php' && isset(ErrorGroup::KINDS[$k])) {
                    $g = Problems::record($k, ['message' => $i['m'] ?? '', 'stack' => $i['s'] ?? null, 'subject' => $i['subject'] ?? null, 'lesson' => $i['lesson'] ?? null,
                        'page' => $i['page'] ?? null, 'version' => $d['v'] ?? null], $hash, (string) $request->userAgent());
                    if ($g && $k === 'open') {
                        app()->terminating(fn () => Problems::notify($g)); // after the answer: the child's page never waits for the mail server
                    }
                }
            }
        } catch (\Throwable) {
            // Losing an error report must never become an error for the child.
        }

        return response()->noContent();
    }

    private static function source(?User $user, mixed $from): string
    {
        return match (true) {
            ! $user => 'visitor', $user->isStaff(), $user->role === 'school' && ! $user->isSchoolStudent() => 'teacher',
            $user->isSchoolStudent(), $from === 'child' => 'child', default => 'parent',
        };
    }

    /** Browsers say where a request comes from: another site cannot fill the list through a visitor's browser. */
    private static function sameSite(Request $r): bool
    {
        return ! in_array($r->headers->get('Sec-Fetch-Site'), ['cross-site'], true);
    }
}
