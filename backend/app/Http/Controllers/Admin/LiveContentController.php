<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\SchoolHomework;
use App\Support\Ar;
use App\Support\LiveContent;
use App\Support\SchoolTasks;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\View\View;
use RuntimeException;

/** «دروس الموقع» in the management panel (admins only): hide and order lessons, publish, and put an earlier release back. */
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
            'basics' => DB::table('content_lessons')->where('subject_key', $key)->whereNull('unit_id')->whereNull('removed_at')->orderBy('sort')->get(['local_id', 'title', 'site_version_id', 'live_version_id', 'draft_version_id']),
            'releases' => DB::table('content_releases as r')->leftJoin('users as u', 'u.id', '=', 'r.created_by')->where('r.subject_key', $key)->orderByDesc('r.no')
                ->limit(30)->get(['r.id', 'r.no', 'r.note', 'r.active', 'r.created_at', 'r.activated_at', 'u.name']),
        ]);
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
            // Our own messages are written for the admin; anything else is a fault and goes to the error page and the log.
            if (get_class($e) !== RuntimeException::class) {
                throw $e;
            }

            return $to->withErrors(['lessons' => $e->getMessage()]);
        }
        if ($no === null) {
            return $to->with('status', $nothing);
        }
        ActivityLog::record($action, $subject, 'الإصدار '.$no);

        return $to->with('status', $done($no));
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
