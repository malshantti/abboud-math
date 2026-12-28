<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\User;
use App\Support\Ar;
use App\Support\Invites;
use App\Support\LessonDrafts;
use App\Support\LiveContent;
use App\Support\Reviews;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\View\View;
use RuntimeException;

/** «المراجعة» in the management panel (admins only): the state of every subject, and who reviews what. */
class ReviewAdminController extends Controller
{
    public function index(Request $request): View
    {
        $subjects = Reviews::subjects($request->user());
        $given = DB::table('reviewer_assignments')->whereNull('revoked_at')->get(['user_id', 'subject_key'])->groupBy('user_id')->map(fn ($r) => $r->pluck('subject_key')->all());
        $reviewers = User::where('role', 'reviewer')->orderBy('name')->get();

        return view('manage.reviews', [
            'subjects' => $subjects, 'totals' => Reviews::totals($subjects), 'reviewers' => $reviewers, 'given' => $given,
            'who' => $reviewers->whereNull('disabled_at')->flatMap(fn ($u) => array_map(fn ($k) => [$k, $u->name], $given[$u->id] ?? []))->groupBy(0)->map(fn ($r) => $r->pluck(1)->all()),
            'open' => DB::table('review_comments as c')->join('review_events as e', 'e.id', '=', 'c.event_id')->whereNull('c.resolved_at')->orderByDesc('c.id')->limit(100)
                ->get(['c.id', 'c.lesson_key', 'c.place', 'c.verdict', 'c.body', 'c.created_at', 'e.actor_name', 'e.subject_key']),
        ]);
    }

    public function invite(Request $request): RedirectResponse
    {
        $request->merge(['email' => mb_strtolower(trim((string) $request->input('email')))]);
        $d = $request->validate(['name' => ['required', 'string', 'max:80'], 'email' => ['required', 'email', 'max:255']] + $this->rules(true),
            ['name.required' => 'اكتب اسم المدقق.', 'email.required' => 'اكتب بريد المدقق.', 'email.email' => 'اكتب بريدًا صحيحًا.', 'subjects.required' => 'اختر مادة واحدة على الأقل.']);
        if ($u = User::where('email', $d['email'])->first()) {
            return back()->withInput()->withErrors(['email' => $u->isReviewer() ? 'هذا البريد لمدقق موجود: عدّل مواده من القائمة.'
                : 'هذا البريد لحساب موجود ('.(User::ROLES[$u->isAdminRole() ? 'admin' : $u->role] ?? 'حساب مدرسة').'). استعمل بريدًا آخر، أو غيّر دور الحساب إلى «مدقق» من صفحة المستخدم ثم أسند إليه المواد هنا.']);
        }
        $u = DB::transaction(function () use ($d, $request) {
            $u = Invites::create(trim($d['name']), $d['email']);
            Reviews::assign($u, $d['subjects'], $request->user()->id);

            return $u;
        });

        return $this->sent($u, 'أُضيف المدقق');
    }

    /** A new link for a reviewer who lost the first one or let it expire. */
    public function link(User $user): RedirectResponse
    {
        abort_unless($user->isReviewer() && ! $user->isDisabled(), 404);

        return $this->sent($user, 'جُهّز رابط جديد، ولم يعد الرابط السابق يعمل');
    }

    private function sent(User $u, string $done): RedirectResponse
    {
        $r = Invites::send($u);
        ActivityLog::record('review.invite', $u->email);

        return redirect()->route('manage.reviews')->with('status', $done.($r['sent'] ? '، ووصلته رسالة بالبريد.' : '، لكن لم تُرسل رسالة البريد. انسخ الرابط وأرسله إليه بنفسك.'))->with('invite', ['name' => $u->name, 'url' => $r['url']]);
    }

    public function assign(Request $request, User $user): RedirectResponse
    {
        abort_unless($user->isReviewer(), 404);
        $subjects = $request->validate($this->rules(false))['subjects'] ?? [];
        Reviews::assign($user, $subjects, $request->user()->id);
        ActivityLog::record('review.assign', $user->email, $subjects ? implode('، ', array_map(Ar::subject(...), $subjects)) : 'بلا مواد');

        return redirect()->route('manage.reviews')->with('status', $subjects ? 'حُفظت مواد المدقق.' : 'لم يعد للمدقق أي مادة، فلا يفتح أي درس.');
    }

    public function resolve(Request $request, int $comment): RedirectResponse
    {
        $done = (bool) $request->validate(['done' => ['required', 'boolean']])['done'];
        $c = Reviews::resolve($comment, $done, $request->user()->id) ?? abort(404);
        ActivityLog::record('review.resolve', $c->lesson_key, $c->place);

        return back()->with('status', $done ? 'أُغلقت الملاحظة. تبقى محفوظة في سجل الدرس.' : 'عادت الملاحظة مفتوحة.');
    }

    /** Sends the draft of a lesson to its reviewer. */
    public function submit(Request $request, string $subject, string $lesson): RedirectResponse
    {
        $l = LessonDrafts::find($subject, $lesson) ?? abort(404);
        $version = (int) $request->validate(['version' => ['required', 'integer', 'min:1']])['version'];
        $to = redirect()->route('manage.lessons.edit', [$subject, $lesson]);
        try {
            Reviews::submit($l, $version);
        } catch (RuntimeException $e) {
            return $to->withErrors(['lesson' => $e->getMessage()]);
        }
        ActivityLog::record('review.submit', $subject, 'الدرس '.$lesson);
        $has = DB::table('reviewer_assignments as a')->join('users as u', 'u.id', '=', 'a.user_id')->where('a.subject_key', $subject)->whereNull('a.revoked_at')->whereNull('u.disabled_at')->where('u.role', 'reviewer')->exists();

        return $to->with('status', $has ? 'وصلت المسودة إلى قائمة المدقق. إن عدّلتها فأرسلها من جديد.' : 'أُرسلت المسودة للمراجعة، لكن لا مدقق لهذه المادة بعد. أضف واحدًا من صفحة «المراجعة».');
    }

    private function rules(bool $some): array
    {
        return ['subjects' => [$some ? 'required' : 'nullable', 'array', 'max:'.count(LiveContent::READY)], 'subjects.*' => ['string', Rule::in(LiveContent::READY)]];
    }
}
