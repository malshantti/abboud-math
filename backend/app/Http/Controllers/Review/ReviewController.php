<?php

namespace App\Http\Controllers\Review;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Support\Ar;
use App\Support\LessonDrafts;
use App\Support\LessonPreview;
use App\Support\Reviews;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use RuntimeException;

/**
 * Where lessons are reviewed: by a reviewer in the subjects given to them, or by an admin in any. A lesson that is not theirs
 * answers 404, as if it were not there. Nothing here reads a student.
 */
class ReviewController extends Controller
{
    /** Tabs of the list => the states in each. */
    private const TABS = ['waiting' => ['waiting', 'stale'], 'changes' => ['changes'], 'approved' => ['approved']];

    public function index(Request $request): View
    {
        $subjects = Reviews::subjects($request->user());
        $subject = in_array($s = $request->query('subject'), $subjects, true) ? $s : ($subjects[0] ?? null);
        $tab = isset(self::TABS[$t = $request->query('tab')]) ? $t : 'waiting';
        $lessons = $subject ? Reviews::lessons([$subject]) : collect();

        return view('review.index', [
            'subjects' => $subjects, 'subject' => $subject, 'tab' => $tab, 'all' => $lessons->count(),
            'counts' => array_map(fn ($states) => $lessons->whereIn('state', $states)->count(), self::TABS),
            'lessons' => $lessons->whereIn('state', self::TABS[$tab])->groupBy(fn ($l) => $l->unit ?? 'الأساسيات'),
        ]);
    }

    public function show(Request $request, string $subject, string $lesson): View
    {
        $l = Reviews::lesson($request->user(), $subject, $lesson) ?? abort(404);

        // Since the last decision, whoever made it: what is worth another look.
        $changes = $l->event?->version_id && $l->event->version_id !== $l->version ? LessonDrafts::diff(LessonDrafts::find($subject, $lesson), (int) $l->event->version_id, $l->version) : null;

        return view('review.lesson', [
            'l' => $l, 'subject' => $subject, 'changes' => $changes, 'sections' => Reviews::parts($l), 'history' => Reviews::history($l->key), 'auto' => Reviews::automatic($l->key, $l->review), 'admin' => $request->user()->isAdminRole(),
            'no' => (int) DB::table('content_versions')->where('id', $l->version)->value('no'), 'next' => $this->next($l),
            'try' => route('review.try', ['version' => $l->version, 'path' => LessonPreview::dir($subject).LessonPreview::PAGE]).LessonDrafts::hash(LessonDrafts::find($subject, $lesson)),
        ]);
    }

    public function store(Request $request, string $subject, string $lesson): RedirectResponse
    {
        $u = $request->user();
        $l = Reviews::lesson($u, $subject, $lesson) ?? abort(404);
        $d = $request->validate([
            'version' => ['required', 'integer', 'min:1'], 'hash' => ['required', 'string', 'size:64'], 'status' => ['required', 'in:approved,changes'],
            'checks' => ['array', 'max:10'], 'checks.*' => [Rule::in(array_keys(Reviews::CHECKS))], 'note' => ['nullable', 'string', 'max:3000'],
            'notes' => ['array', 'max:200'], 'notes.*.at' => ['nullable', 'string', 'max:160'], 'notes.*.verdict' => ['nullable', Rule::in(array_keys(Reviews::VERDICTS))], 'notes.*.body' => ['nullable', 'string', 'max:3000'],
        ], ['note.max' => 'الملاحظة العامة طويلة: الحد 3000 حرف.', 'notes.*.body.max' => 'إحدى الملاحظات طويلة: الحد 3000 حرف.', 'notes.*.verdict.*' => 'اختر لكل ملاحظة: يحتاج تعديلًا أو خطأ.']);
        $notes = array_values(array_filter(array_map(fn ($n) => ['at' => $n['at'] ?? null, 'verdict' => $n['verdict'] ?? 'fix', 'body' => trim((string) ($n['body'] ?? ''))], $d['notes'] ?? []), fn ($n) => $n['body'] !== ''));
        $here = redirect()->route('review.lesson', [$subject, $lesson]);
        try {
            Reviews::decide($u, $subject, $lesson, (int) $d['version'], $d['hash'], $d['status'], $d['checks'] ?? [], $d['note'] ?? null, $notes);
        } catch (RuntimeException $e) {
            if (get_class($e) !== RuntimeException::class) {
                throw $e;
            }

            return $here->withErrors(['lesson' => $e->getMessage()]);
        }
        ActivityLog::record('review.decide', $subject, 'الدرس '.$lesson.': '.($d['status'] === 'approved' ? 'اعتماد' : 'طلب تعديل'));
        $done = $d['status'] === 'approved' ? 'اعتُمد «'.$l->title.'».' : 'أُرسلت ملاحظاتك على «'.$l->title.'».';
        $next = $this->next($l);

        return ($next ? redirect()->route('review.lesson', [$subject, $next->local_id]) : redirect()->route('review.home', ['subject' => $subject]))
            ->with('status', $done.($next ? ' هذا هو الدرس التالي.' : ' لم يبقَ في هذه المادة درس ينتظر.'))->with('decided', $l->version);
    }

    /** «جرّب كطالب» for the version under review only. */
    public function try(Request $request, int $version, string $path): Response|RedirectResponse
    {
        $key = (string) DB::table('content_versions')->where('id', $version)->value('lesson_key');
        [$subject, $id] = array_pad(explode('/', $key, 2), 2, '');
        abort_unless(Reviews::lesson($request->user(), $subject, $id)?->version === $version, 404);

        return LessonPreview::answer(LessonDrafts::find($subject, $id) ?? abort(404), $version, $path, 'review.try');
    }

    /** The lesson after this one that still waits, going round to the start of the subject. */
    private function next(object $l): ?object
    {
        $all = Reviews::lessons([$l->subject_key])->values();
        $at = $all->search(fn ($x) => $x->key === $l->key);

        return $all->slice($at === false ? 0 : $at + 1)->concat($all->take($at === false ? 0 : $at))->first(fn ($x) => in_array($x->state, self::TABS['waiting'], true));
    }
}
