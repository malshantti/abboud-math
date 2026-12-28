<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\SchoolHomework;
use App\Support\Ar;
use App\Support\LiveContent;
use App\Support\MadeLessons;
use App\Support\SchoolTasks;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use RuntimeException;

/** «دروس الموقع» in the management panel (admins only): add, hide and order lessons, publish, and put an earlier release back. */
class LiveContentController extends Controller
{
    public function index(Request $request): View
    {
        $ready = DB::table('content_subjects')->whereIn('key', LiveContent::READY)->whereNull('removed_at')->orderBy('sort')->pluck('key')->all();
        $key = is_string($q = $request->query('subject')) && in_array($q, $ready, true) ? $q : ($ready[0] ?? null);
        if ($key === null) {
            return view('manage.lessons', ['key' => null]);
        }
        $active = LiveContent::active($key);

        return view('manage.lessons', [
            'key' => $key, 'ready' => $ready, 'tree' => LiveContent::tree($key), 'active' => $active, 'status' => LiveContent::status($key), 'homework' => $this->homework($key),
            'pending' => MadeLessons::pending($key), 'made' => MadeLessons::units($key), 'plays' => MadeLessons::plays($key),
            'basics' => DB::table('content_lessons')->where('subject_key', $key)->where('made', false)->whereNull('unit_id')->whereNull('removed_at')->orderBy('sort')->get(['local_id', 'title', 'site_version_id', 'live_version_id', 'draft_version_id']),
            'releases' => DB::table('content_releases as r')->leftJoin('users as u', 'u.id', '=', 'r.created_by')->where('r.subject_key', $key)->orderByDesc('r.no')
                ->limit(30)->get(['r.id', 'r.no', 'r.note', 'r.active', 'r.created_at', 'r.activated_at', 'u.name']),
        ]);
    }

    /** The form for a new lesson. Nothing is made until it is sent. */
    public function add(string $subject): View
    {
        abort_unless(in_array($subject, LiveContent::READY, true) && DB::table('content_subjects')->where('key', $subject)->whereNull('removed_at')->exists(), 404);

        return view('manage.lesson-add', ['key' => $subject] + MadeLessons::places($subject));
    }

    public function create(Request $request, string $subject): RedirectResponse
    {
        $d = $request->validate(['title' => ['required', 'string', 'max:120', 'not_regex:/[<>]/'], 'unit' => ['nullable', 'string', 'max:80'], 'part' => ['nullable', 'string', 'max:120'],
            'unit_title' => ['nullable', 'string', 'max:120', 'not_regex:/[<>]/'], 'section' => ['nullable', 'string', 'max:20']],
            ['title.required' => 'اكتب العنوان.', 'title.max' => 'العنوان طويل: الحد 120 حرفًا.', 'unit_title.max' => 'اسم الوحدة طويل: الحد 120 حرفًا.', 'not_regex' => 'اكتب الاسم بلا الإشارتين < و>.']);
        try {
            $id = MadeLessons::create($subject, $d, $request->user()->id);
        } catch (RuntimeException $e) {
            return $this->sorry($e, redirect()->route('manage.lessons.add', $subject)->withInput());
        }
        ActivityLog::record('content.create', $subject, 'الدرس '.$id);

        return redirect()->route('manage.lessons.edit', [$subject, $id])->with('status', 'أُضيف الدرس مسودةً فارغة. املأه واحفظه وجرّبه، ولا يراه الأطفال حتى تنشره.');
    }

    /** The form for a new lab or adventure. */
    public function addPlay(string $subject): View
    {
        abort_unless(in_array($subject, LiveContent::READY, true) && DB::table('content_subjects')->where('key', $subject)->whereNull('removed_at')->exists(), 404);

        return view('manage.play-add', ['key' => $subject]);
    }

    public function createPlay(Request $request, string $subject): RedirectResponse
    {
        $d = $request->validate(['place' => ['required', Rule::in(array_keys(MadeLessons::PLACES))], 'play' => ['required', Rule::in(array_keys(MadeLessons::PLAYS))], 'title' => ['required', 'string', 'max:80', 'not_regex:/[<>]/']],
            ['title.required' => 'اكتب العنوان.', 'title.max' => 'العنوان طويل: الحد 80 حرفًا.', 'not_regex' => 'اكتب العنوان بلا إشارتي < و>.', 'place.*' => 'اختر أين يظهر.', 'play.*' => 'اختر النوع.']);
        try {
            $id = MadeLessons::createPlay($subject, $d['place'], $d['play'], $d['title'], $request->user()->id);
        } catch (RuntimeException $e) {
            return $this->sorry($e, redirect()->route('manage.lessons.play-add', $subject)->withInput());
        }
        ActivityLog::record('content.create', $subject, MadeLessons::PLACES[$d['place']].' '.$id);

        return redirect()->route('manage.lessons.edit', [$subject, $id])->with('status', 'أُضيف مسودةً فارغة. املأه واحفظه وجرّبه، ولا يراه الأطفال حتى تنشره.');
    }

    public function hidePlay(Request $request, string $subject, string $lesson): RedirectResponse
    {
        $hide = $request->validate(['hide' => ['required', 'boolean']])['hide'];

        return $this->run($subject, 'content.publish', fn () => LiveContent::hidePlay($subject, $lesson, (bool) $hide, $request->user()->id),
            fn ($no) => ($hide ? 'اختفى عن الأطفال' : 'عاد ظاهرًا للأطفال').' في الإصدار '.Ar::num($no).'.', 'لم يتغيّر شيء.');
    }

    public function rename(Request $request, string $subject, string $unit): RedirectResponse
    {
        $title = MadeLessons::words($request->validate(['title' => ['required', 'string', 'max:120', 'not_regex:/[<>]/']], ['title.required' => 'اكتب اسم الوحدة.', 'title.max' => 'اسم الوحدة طويل: الحد 120 حرفًا.', 'not_regex' => 'اكتب الاسم بلا الإشارتين < و>.'])['title']);

        return $this->run($subject, 'content.rename', fn () => LiveContent::rename($subject, $unit, $title, $request->user()->id),
            fn ($no) => 'تغيّر اسم الوحدة في الإصدار '.Ar::num($no).'.', 'حُفظ اسم الوحدة.');
    }

    public function discard(string $subject, string $lesson): RedirectResponse
    {
        $to = redirect()->route('manage.lessons', ['subject' => $subject]);
        try {
            MadeLessons::discard($subject, $lesson);
        } catch (RuntimeException $e) {
            return $this->sorry($e, $to);
        }
        ActivityLog::record('content.discard', $subject, 'الدرس '.$lesson);

        return $to->with('status', 'حُذفت المسودة. لم يرها أي طفل.');
    }

    public function publish(Request $request, string $subject): RedirectResponse
    {
        $id = ['string', 'max:96'];
        $d = $request->validate([
            'seen' => ['required', 'integer', 'min:0'], 'units' => ['required', 'array', 'max:200'], 'units.*' => $id,
            'lessons' => ['required', 'array', 'max:200'], 'lessons.*' => ['array', 'max:400'], 'lessons.*.*' => $id,
            'hidden_units' => ['array', 'max:200'], 'hidden_units.*' => $id, 'hidden_lessons' => ['array', 'max:2000'], 'hidden_lessons.*' => $id,
        ]);
        $want = ['units' => array_values($d['units']), 'lessons' => array_map('array_values', $d['lessons']),
            'hidden_units' => array_values(array_unique($d['hidden_units'] ?? [])), 'hidden_lessons' => array_values(array_unique($d['hidden_lessons'] ?? []))];

        return $this->run($subject, 'content.publish', fn () => LiveContent::publish($subject, $want, (int) $d['seen'], $request->user()->id),
            fn ($no) => 'نُشر الإصدار '.Ar::num($no).'. يظهر عند الأطفال عند فتح المادة من جديد.', 'لم تغيّر شيئًا، فلم يُنشر إصدار جديد.');
    }

    public function original(Request $request, string $subject): RedirectResponse
    {
        $seen = (int) $request->validate(['seen' => ['required', 'integer', 'min:0']])['seen'];

        return $this->run($subject, 'content.publish', fn () => LiveContent::original($subject, $seen, $request->user()->id),
            fn ($no) => 'رجعت الدروس كما هي في ملفات الموقع (الإصدار '.Ar::num($no).').', 'لم يُنشر أي تعديل بعد، فالدروس كما هي في ملفات الموقع.');
    }

    public function restore(Request $request, string $subject, int $release): RedirectResponse
    {
        $seen = (int) $request->validate(['seen' => ['required', 'integer', 'min:0']])['seen'];

        return $this->run($subject, 'content.restore', fn () => LiveContent::restore($subject, $release, $seen),
            fn ($no) => 'استُرجع الإصدار '.Ar::num($no).'.', 'هذا الإصدار هو المنشور الآن.');
    }

    public function rewrite(string $subject): RedirectResponse
    {
        return $this->run($subject, 'content.rewrite', function () use ($subject) {
            LiveContent::rewrite($subject);

            return (int) (LiveContent::active($subject)->no ?? 0) ?: null;
        }, fn ($no) => 'كُتب ملف الإصدار '.Ar::num($no).' من جديد.', 'لا إصدار منشور لهذه المادة.');
    }

    private function run(string $subject, string $action, callable $do, callable $done, string $nothing): RedirectResponse
    {
        $to = redirect()->route('manage.lessons', ['subject' => $subject]);
        try {
            $no = $do();
        } catch (RuntimeException $e) {
            return $this->sorry($e, $to);
        }
        if ($no === null) {
            return $to->with('status', $nothing);
        }
        ActivityLog::record($action, $subject, 'الإصدار '.$no);

        return $to->with('status', $done($no));
    }

    /** Our own messages are written for the admin; anything else is a fault and goes to the error page and the log. */
    private function sorry(RuntimeException $e, RedirectResponse $to): RedirectResponse
    {
        if (get_class($e) !== RuntimeException::class) {
            throw $e;
        }

        return $to->withErrors(['lessons' => $e->getMessage()]);
    }

    /** Lesson id (or unit id, for a unit test) => homework still open on it, so that nobody hides a lesson a class is working on without knowing. */
    private function homework(string $key): array
    {
        $n = [];
        foreach (SchoolHomework::where('subject', $key)->where('is_test', false)->where(fn ($q) => $q->whereNull('due_at')->orWhere('due_at', '>=', now()))->get(['items']) as $h) {
            foreach (array_unique(array_map(fn ($id) => SchoolTasks::siteLesson($key, preg_replace('/^T:/', '', (string) $id)), (array) $h->items)) as $id) {
                $n[$id] = ($n[$id] ?? 0) + 1;
            }
        }

        return $n;
    }
}
