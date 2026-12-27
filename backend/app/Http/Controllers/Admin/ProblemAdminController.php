<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ErrorGroup;
use App\Models\ProblemReport;
use App\Support\Problems;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/** «البلاغات» in the management panel (admins only): what people reported, and the errors the site caught by itself. */
class ProblemAdminController extends Controller
{
    public const FILTERS = ['open' => 'المفتوحة'] + ProblemReport::STATUSES + ['all' => 'الكل'];

    public function index(Request $request): View
    {
        Problems::pruneDaily();
        [$f, $q] = $this->filtered($request, ProblemReport::query()->with('user:id,name,role,is_admin,school_role'));
        if (isset(ProblemReport::CATEGORIES[$c = self::pick($request, 'category')])) {
            $q->where('category', $c);
        }
        if (in_array($b = self::pick($request, 'browser'), Problems::BROWSERS, true)) {
            $q->where('browser', $b);
        }

        return view('manage.problems', $this->shared('reports', $f) + [
            'reports' => $q->orderByDesc('id')->paginate(25)->withQueryString(),
            'worst' => ProblemReport::selectRaw('subject, lesson, max(lesson_title) as title, count(*) as n')->whereNotNull('subject')->whereNotNull('lesson')
                ->whereIn('status', ProblemReport::OPEN)->groupBy('subject', 'lesson')->havingRaw('count(*) > 1')->orderByDesc('n')->limit(5)->get(),
        ]);
    }

    public function errors(Request $request): View
    {
        Problems::pruneDaily();
        [$f, $q] = $this->filtered($request, ErrorGroup::query());
        if (isset(ErrorGroup::KINDS[$k = self::pick($request, 'kind')])) {
            $q->where('kind', $k);
        }
        if (in_array($b = self::pick($request, 'browser'), Problems::BROWSERS, true)) {
            $q->whereHas('events', fn ($e) => $e->where('browser', $b));
        }

        return view('manage.problem-errors', $this->shared('errors', $f) + [
            'groups' => $q->with(['events' => fn ($e) => $e->latest('id')->limit(6)])->orderByDesc('last_seen')->orderByDesc('id')->paginate(25)->withQueryString(),
        ]);
    }

    public function update(Request $request, ProblemReport $report): RedirectResponse
    {
        $d = $request->validate(['status' => ['required', Rule::in(array_keys(ProblemReport::STATUSES))], 'note' => ['nullable', 'string', 'max:600']], ['note.max' => 'الملاحظة أطول من 600 حرف.']);
        $report->update(['status' => $d['status'], 'note' => $d['note'] ?? null, 'resolved_at' => in_array($d['status'], ProblemReport::OPEN, true) ? null : ($report->resolved_at ?? now())]);
        ActivityLog::record('problem.update', 'بلاغ '.$report->id, ProblemReport::STATUSES[$d['status']]);

        return back()->with('status', 'حُفظ البلاغ: '.ProblemReport::STATUSES[$d['status']].'.');
    }

    public function updateError(Request $request, ErrorGroup $group): RedirectResponse
    {
        $d = $request->validate(['status' => ['required', Rule::in(array_keys(ProblemReport::STATUSES))]]);
        $open = in_array($d['status'], ProblemReport::OPEN, true);
        $group->update(['status' => $d['status'], 'resolved_at' => $open ? null : now(), 'fixed_version' => $d['status'] === 'fixed' ? $group->app_version : null]);
        ActivityLog::record('problem.update', 'خطأ '.$group->id, ProblemReport::STATUSES[$d['status']]);

        return back()->with('status', 'حُفظ: '.ProblemReport::STATUSES[$d['status']].'.'.($d['status'] === 'fixed' ? ' إن عاد الخطأ سيظهر هنا من جديد.' : ''));
    }

    public function destroy(ProblemReport $report): RedirectResponse
    {
        if ($path = Problems::imagePath($report->image)) {
            @unlink($path);
        }
        ActivityLog::record('problem.delete', 'بلاغ '.$report->id);
        $report->delete();

        return back()->with('status', 'حُذف البلاغ وصورته.');
    }

    public function image(ProblemReport $report): BinaryFileResponse
    {
        abort_unless($path = Problems::imagePath($report->image), 404);

        return response()->file($path, ['Content-Type' => 'image/webp', 'X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store']);
    }

    /** Status, grade and subject work the same way on both pages. */
    private function filtered(Request $request, Builder $q): array
    {
        $f = array_key_exists($s = self::pick($request, 'status'), self::FILTERS) ? $s : 'open';
        if ($f === 'open') {
            $q->whereIn('status', ProblemReport::OPEN);
        } elseif ($f !== 'all') {
            $q->where('status', $f);
        }
        if (preg_match('/^\d{1,2}$/', $g = self::pick($request, 'grade'))) {
            $q->where('subject', 'like', 'g'.$g.'-%');
        }
        if (preg_match('/^[a-z]{2,12}$/', $s = self::pick($request, 'subject'))) {
            $q->where('subject', 'like', 'g%-'.$s);
        }

        return [$f, $q];
    }

    /** A filter from the address: text only, whatever shape it came in. */
    private static function pick(Request $request, string $key): string
    {
        return is_scalar($v = $request->query($key, '')) ? (string) $v : '';
    }

    private function shared(string $tab, string $f): array
    {
        $catalog = \App\Models\Setting::catalog();
        $subjects = [];
        foreach ($catalog as $code => $c) {
            $subjects[explode('-', $code, 2)[1] ?? $code] ??= $c[1];
        }

        return ['tab' => $tab, 'f' => $f, 'counts' => Problems::counts(), 'alerts' => Problems::alerts(), 'subjects' => $subjects,
            'pick' => fn (string $k) => self::pick(request(), $k),
            'siteRoot' => rtrim(\App\Support\PublicUrls::siteRoot(), '/')];
    }
}
