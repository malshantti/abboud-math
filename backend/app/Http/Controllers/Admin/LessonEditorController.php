<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Support\Ar;
use App\Support\LessonDrafts;
use App\Support\LessonForm;
use App\Support\LessonMedia;
use App\Support\LessonPreview;
use App\Support\LessonSound;
use App\Support\LiveContent;
use App\Support\MadeLessons;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;
use RuntimeException;

/** Editing one lesson (admins only): save a draft, see what differs, try it as a student, publish it. */
class LessonEditorController extends Controller
{
    /** What the editor may send: far more than the longest lesson of the site (90 KB). */
    private const MAX = 2000000;

    public function edit(string $subject, string $lesson): View
    {
        $l = $this->lesson($subject, $lesson);
        $now = LessonDrafts::current($l);
        $v = LessonDrafts::version($l, $now);
        $content = LessonDrafts::content($l, $v);
        $site = LessonDrafts::content($l, LessonDrafts::version($l, (int) $l->site_version_id));

        return view('manage.lesson-edit', [
            'l' => $l, 'v' => $v, 'subject' => $subject, 'title' => LiveContent::title($now) ?? $l->title,
            'missing' => $l->made && ! $l->live_version_id ? MadeLessons::missing($content, $l->shape) : [],
            'data' => ['version' => $now, 'new' => $l->live_version_id === null, 'draft' => (int) $l->draft_version_id, 'live' => (int) $l->live_version_id, 'sections' => LessonForm::model($content, $l->shape), 'changes' => $this->changes($l),
                'dir' => LessonMedia::dir($subject), 'name' => str_replace(['/', ':'], '-', $l->key), 'voice' => ($family = LessonSound::family($subject)) ? ['family' => $family, 'scripts' => LessonSound::scripts($subject), 'at' => (object) LessonSound::of($subject, $content, $site, $l->shape)] : null,
                'urls' => ['save' => route('manage.lessons.save', [$subject, $lesson]), 'compare' => route('manage.lessons.compare', [$subject, $lesson]), 'media' => route('manage.lessons.media', [$subject, $lesson]), 'library' => route('manage.media.list'),
                    'try' => route('manage.lessons.try', ['version' => 0, 'path' => LessonPreview::dir($subject).LessonPreview::PAGE]), 'hash' => LessonDrafts::hash($l)]],
            'versions' => DB::table('content_versions as v')->leftJoin('users as u', 'u.id', '=', 'v.author_id')->where('v.lesson_key', $l->key)->orderByDesc('v.no')
                ->limit(40)->get(['v.id', 'v.no', 'v.origin', 'v.created_at', 'v.published_at', 'u.name']),
        ]);
    }

    public function save(Request $request, string $subject, string $lesson): JsonResponse
    {
        $l = $this->lesson($subject, $lesson);
        // The lesson comes as text inside the request, because Laravel trims texts and turns empty ones into null.
        $d = $request->validate(['from' => ['required', 'integer', 'min:1'], 'seen' => ['required', 'integer', 'min:1'], 'data' => ['required', 'string', 'max:'.self::MAX]]);
        $sent = json_decode($d['data'], true, 40);
        if (! is_array($sent)) {
            return response()->json(['message' => 'لم يصل التعديل كاملًا. جرّب مرة أخرى.'], 422);
        }
        try {
            $r = LessonDrafts::save($l, (int) $d['from'], (int) $d['seen'], $sent, $request->user()->id);
        } catch (RuntimeException $e) {
            return $this->sorry($e);
        }
        if (isset($r['errors'])) {
            return response()->json(['message' => 'لم يُحفظ: '.(count($r['errors']) === 1 ? 'في الدرس حقل يحتاج تصحيحًا.' : 'في الدرس حقول تحتاج تصحيحًا.'), 'errors' => $r['errors']], 422);
        }
        $l = $this->lesson($subject, $lesson);
        if (isset($r['conflict'])) {
            $v = LessonDrafts::version($l, $r['conflict']);

            return response()->json(['message' => 'حُفظ تعديل آخر على هذا الدرس بعد أن فتحته.', 'conflict' => ['version' => $r['conflict'], 'by' => $v->name ?? null, 'when' => Ar::date($v->created_at),
                'changes' => LessonDrafts::diff($l, (int) $d['from'], $r['conflict'])]], 409);
        }

        return response()->json(['version' => $r['version'], 'no' => Ar::num(LessonDrafts::version($l, $r['version'])->no), 'draft' => (int) $l->draft_version_id, 'title' => LiveContent::title($r['version']), 'changes' => $this->changes($l),
            'missing' => $l->made && ! $l->live_version_id ? MadeLessons::missing(LessonDrafts::content($l, LessonDrafts::version($l, $r['version'])), $l->shape) : []]);
    }

    /** Keeps a picture or a recording for this lesson. It is in the lesson only after the lesson is saved with it. */
    public function media(Request $request, string $subject, string $lesson): JsonResponse
    {
        $this->lesson($subject, $lesson);
        $d = $request->validate(['kind' => ['required', 'in:image,audio'], 'file' => ['required', 'file', 'max:16384']],
            ['file.required' => 'لم يصل الملف. جرّب مرة أخرى.', 'file.uploaded' => 'لم يصل الملف، أو أنه كبير جدًا.', 'file.max' => 'الملف كبير جدًا.']);
        try {
            $f = LessonMedia::take($d['file'], $d['kind']);
        } catch (RuntimeException $e) {
            return $this->sorry($e);
        }
        ActivityLog::record('media.upload', $f['path'], $subject.' '.$lesson);

        return response()->json($f);
    }

    /** Differences between a version and the one after it in time, or any two. */
    public function compare(Request $request, string $subject, string $lesson): JsonResponse
    {
        $d = $request->validate(['a' => ['required', 'integer', 'min:1'], 'b' => ['required', 'integer', 'min:1']]);
        $diff = LessonDrafts::diff($this->lesson($subject, $lesson), (int) $d['a'], (int) $d['b']);

        return $diff === null ? response()->json(['message' => 'هذه النسخة غير موجودة.'], 404) : response()->json(['changes' => $diff]);
    }

    /** Goes on from an earlier version, or (without one) leaves the draft. */
    public function take(Request $request, string $subject, string $lesson): RedirectResponse
    {
        $l = $this->lesson($subject, $lesson);
        $d = $request->validate(['seen' => ['required', 'integer', 'min:1'], 'version' => ['nullable', 'integer', 'min:1']]);
        $to = redirect()->route('manage.lessons.edit', [$subject, $lesson]);
        try {
            LessonDrafts::take($l, isset($d['version']) ? (int) $d['version'] : null, (int) $d['seen']);
        } catch (RuntimeException $e) {
            return $this->sorry($e, $to);
        }

        return $to->with('status', isset($d['version']) ? 'صارت هذه النسخة مسودة الدرس. راجعها ثم انشرها.' : 'تُركت المسودة. وهي باقية في «نسخ الدرس» إن احتجت إليها.');
    }

    public function publish(Request $request, string $subject, string $lesson): RedirectResponse
    {
        $l = $this->lesson($subject, $lesson);
        $version = (int) $request->validate(['version' => ['required', 'integer', 'min:1']])['version'];
        $to = redirect()->route('manage.lessons.edit', [$subject, $lesson]);
        try {
            $no = LiveContent::publishDraft($subject, $lesson, $version, $request->user()->id);
        } catch (RuntimeException $e) {
            return $this->sorry($e, $to);
        }
        ActivityLog::record('content.publish', $subject, 'الدرس '.$lesson.'، الإصدار '.$no);

        return $to->with('status', (MadeLessons::isPlay($l->kind) ? 'نُشر في الإصدار ' : 'نُشر الدرس في الإصدار ').Ar::num($no).($l->hidden || $l->unit_hidden ? '. لكنه مخفي الآن، فلا يراه الأطفال حتى تظهره.' : '. يظهر عند الأطفال عند فتح المادة من جديد.'));
    }

    /** «جرّب كطالب»: the subject's page with this version in it. */
    public function try(int $version, string $path): Response|RedirectResponse
    {
        $key = (string) DB::table('content_versions')->where('id', $version)->value('lesson_key');
        [$subject, $id] = array_pad(explode('/', $key, 2), 2, '');
        $l = $this->lesson($subject, $id);
        $dir = LessonPreview::dir($subject);
        $path = LessonPreview::resolve($path);
        if ($path === rtrim($dir, '/')) {
            return redirect()->route('manage.lessons.try', ['version' => $version, 'path' => $dir.LessonPreview::PAGE]);
        }
        if ($path === LiveContent::path($subject)) {
            try {
                return response(LiveContent::preview($subject, $id, $version), 200, ['Content-Type' => 'text/javascript; charset=utf-8']);
            } catch (RuntimeException $e) {
                abort(404);
            }
        }
        if ($path === $dir.LessonPreview::PAGE) {
            $html = LessonPreview::html($l, trim((LiveContent::title($version) ?? $l->title).' (النسخة '.Ar::num(LessonDrafts::version($l, $version)->no).')'));

            return $html === null ? abort(404) : response($html, 200, ['Content-Type' => 'text/html; charset=utf-8']);
        }
        // Pictures, sounds and scripts that the page asks for by itself are the site's own files.
        if (preg_match('/\.(?!html$)[a-z0-9]{2,12}$/i', $path) && ! str_starts_with($path, 'admin-api/')) {
            return redirect()->away('/'.implode('/', array_map(rawurlencode(...), explode('/', $path))));
        }

        return response()->view('manage.lesson-left', ['l' => $l, 'subject' => $subject, 'version' => $version, 'to' => route('manage.lessons.try', ['version' => $version, 'path' => $dir.LessonPreview::PAGE]).LessonDrafts::hash($l)], 404);
    }

    private function lesson(string $subject, string $id): object
    {
        return LessonDrafts::find($subject, $id) ?? abort(404);
    }

    /** What children will see change when the draft is published; null without a draft. */
    private function changes(object $l): ?array
    {
        return $l->draft_version_id && $l->live_version_id ? LessonDrafts::diff($l, (int) $l->live_version_id, (int) $l->draft_version_id) : null;
    }

    /** Our own messages are written for the admin; anything else is a fault and goes to the error page and the log. */
    private function sorry(RuntimeException $e, ?RedirectResponse $to = null): JsonResponse|RedirectResponse
    {
        if (get_class($e) !== RuntimeException::class) {
            throw $e;
        }

        return $to ? $to->withErrors(['lesson' => $e->getMessage()]) : response()->json(['message' => $e->getMessage()], 422);
    }
}
