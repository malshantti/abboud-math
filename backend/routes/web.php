<?php

use App\Http\Controllers\Admin\WorkspaceAssetController;
use App\Http\Controllers\Admin\WorkspaceController;
use App\Http\Controllers\Account\AuthController as AccountAuth;
use App\Http\Controllers\Account\HomeController as AccountHome;
use App\Http\Controllers\Admin\ManageController as Manage;
use App\Http\Controllers\Api\SyncController;
use App\Http\Controllers\Auth\AuthenticatedSessionController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
})->name('home');

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthenticatedSessionController::class, 'create'])->name('login');
    Route::post('/login', [AuthenticatedSessionController::class, 'store'])->name('login.store');
    // Public staff URL (root .htaccess rewrites /teacher/login into the app; Laravel still sees this path).
    Route::get('/teacher/login', [AuthenticatedSessionController::class, 'create']);
    Route::post('/teacher/login', [AuthenticatedSessionController::class, 'store']);
});

Route::view('/admin', 'admin.index')
    ->middleware(['auth', 'can:access-admin'])
    ->name('admin.index');

Route::prefix('admin')->middleware(['auth', 'can:access-admin'])->group(function () {
    Route::get('api/session', fn () => response()->json(['token' => csrf_token()]));
    Route::get('assets/{asset}', WorkspaceAssetController::class)->where('asset', '.*')->name('admin.assets');
    Route::get('api/summary', [WorkspaceController::class, 'summary']);
    Route::get('api/documents', [WorkspaceController::class, 'index']);
    Route::post('api/documents', [WorkspaceController::class, 'store']);
    Route::get('api/documents/{document}', [WorkspaceController::class, 'show'])->whereNumber('document');
    Route::put('api/documents/{document}', [WorkspaceController::class, 'update'])->whereNumber('document');
    Route::delete('api/documents/{document}', [WorkspaceController::class, 'trash'])->whereNumber('document');
    Route::post('api/documents/{document}/restore', [WorkspaceController::class, 'restore'])->whereNumber('document');
    Route::get('api/documents/{document}/publications', [App\Http\Controllers\Admin\PublishController::class, 'index'])->whereNumber('document');
    // Drafts are for the whole team; what students see is the admin's decision only.
    Route::middleware('can:manage-site')->group(function () {
        Route::post('api/documents/{document}/publish', [App\Http\Controllers\Admin\PublishController::class, 'publish'])->whereNumber('document');
        Route::post('api/documents/{document}/unpublish', [App\Http\Controllers\Admin\PublishController::class, 'unpublish'])->whereNumber('document');
        Route::post('api/publications/{publication}/activate', [App\Http\Controllers\Admin\PublishController::class, 'activate'])->whereNumber('publication');
    });
});

// ---- Parents and students (public accounts) ----
Route::get('/brand/{asset}', App\Http\Controllers\PublicAssetController::class)->where('asset', '[a-z0-9./-]+')->name('brand.asset');
Route::prefix('account')->group(function () {
    Route::middleware('guest')->group(function () {
        Route::get('register', [AccountAuth::class, 'registerForm'])->name('account.register');
        Route::post('register', [AccountAuth::class, 'register'])->middleware('throttle:register')->name('account.register.store');
        Route::get('login', [AccountAuth::class, 'loginForm'])->name('account.login');
        Route::post('login', [AccountAuth::class, 'login'])->middleware('throttle:account-login')->name('account.login.store');
        Route::get('google', [App\Http\Controllers\Account\GoogleAuthController::class, 'redirect'])->middleware('throttle:20,1')->name('account.google');
        Route::get('google/callback', [App\Http\Controllers\Account\GoogleAuthController::class, 'callback'])->middleware('throttle:20,1')->name('account.google.callback');
        Route::get('forgot-password', [AccountAuth::class, 'forgotForm'])->name('account.password.request');
        Route::post('forgot-password', [AccountAuth::class, 'sendResetLink'])->middleware('throttle:password-email')->name('account.password.email');
        Route::get('reset-password/{token}', [AccountAuth::class, 'resetForm'])->name('account.password.reset');
        Route::post('reset-password', [AccountAuth::class, 'reset'])->middleware('throttle:password-email')->name('account.password.update');
    });
    Route::get('verify/{id}/{hash}', [AccountAuth::class, 'verify'])->whereNumber('id')->middleware('throttle:20,1')->name('account.verify');
    Route::post('logout', [AccountAuth::class, 'logout'])->middleware('auth')->name('account.logout');
    Route::middleware(['auth', App\Http\Middleware\FamilyAccount::class])->group(function () {
        Route::get('/', [AccountHome::class, 'index'])->name('account.home');
        Route::post('verify/resend', [AccountAuth::class, 'resendVerification'])->middleware('throttle:verify-resend')->name('account.verify.resend');
        Route::post('students', [AccountHome::class, 'storeStudent'])->name('account.students.store');
        Route::put('students/{student}', [AccountHome::class, 'updateStudent'])->name('account.students.update');
        Route::delete('students/{student}', [AccountHome::class, 'destroyStudent'])->name('account.students.destroy');
        Route::post('students/{student}/join', [AccountHome::class, 'joinClass'])->middleware('throttle:10,1')->name('account.students.join');
        Route::delete('students/{student}/classes/{classroom}', [AccountHome::class, 'leaveClass'])->name('account.students.leave');
        Route::get('students/{student}/report', [App\Http\Controllers\ReportController::class, 'parent'])->name('account.report');
        Route::post('students/{student}/report/share', [App\Http\Controllers\ReportController::class, 'share'])->middleware('throttle:10,1')->name('account.report.share');
        Route::delete('students/{student}/report/share', [App\Http\Controllers\ReportController::class, 'unshare'])->name('account.report.unshare');
        Route::post('reminders', [AccountHome::class, 'toggleReminders'])->name('account.reminders');
        Route::post('phone', [AccountHome::class, 'updatePhone'])->middleware('throttle:10,1')->name('account.phone');
        Route::get('subscribe', [AccountHome::class, 'subscribe'])->name('account.subscribe');
        Route::post('subscribe', [AccountHome::class, 'requestSubscription'])->middleware('throttle:10,1')->name('account.subscribe.store');
        Route::post('subscribe/free', [AccountHome::class, 'freeMonth'])->middleware('throttle:10,1')->name('account.subscribe.free');
        Route::post('qaryati/trial', [AccountHome::class, 'villageTrial'])->middleware('throttle:10,1')->name('account.village.trial');
        Route::post('qaryati/weekly', [AccountHome::class, 'villageWeekly'])->middleware('throttle:10,1')->name('account.village.weekly');
    });
});
// «قريتي»: the link in the weekly email turns that email off without a sign-in (signed URL; the page asks once, then a POST does it).
Route::get('/qaryati/weekly/off/{user}', [AccountHome::class, 'villageWeeklyOff'])->middleware(['signed', 'throttle:30,1'])->name('village.weekly.off');
Route::post('/qaryati/weekly/off/{user}', [AccountHome::class, 'villageWeeklyOff'])->middleware(['signed', 'throttle:30,1'])->name('village.weekly.off.store');
// Read-only progress report share link (unguessable 40-char token, revocable by the parent).
Route::get('/report/{token}', [App\Http\Controllers\ReportController::class, 'shared'])->middleware('throttle:30,1')->name('report.shared');

// Named so Laravel's password broker can build links.
Route::get('/password-reset/{token}', fn (string $token) => redirect()->route('account.password.reset', ['token' => $token] + request()->query()))->name('password.reset');

// ---- Family journey beacon (fire-and-forget from the static site; no CSRF, rate-limited, no personal data) ----
Route::post('/api/t', [App\Http\Controllers\Api\FunnelController::class, 'store'])->middleware('throttle:funnel')->name('funnel.beacon');

// ---- «أبلغ عن مشكلة» and automatic errors from the static site (no account, no CSRF token, rate-limited) ----
Route::post('/api/report', [App\Http\Controllers\Api\ProblemController::class, 'report'])->middleware('throttle:report')->name('problems.report');
Route::post('/api/err', [App\Http\Controllers\Api\ProblemController::class, 'errors'])->middleware('throttle:err')->name('problems.errors');

// ---- Progress sync API for the static site (same origin: /admin-api/api/...) ----
Route::prefix('api')->middleware('throttle:api-sync')->group(function () {
    Route::get('site', [SyncController::class, 'site']);
    Route::get('public/prices', [SyncController::class, 'prices']);
    Route::get('public/content', [App\Http\Controllers\Admin\PublishController::class, 'public']);
    Route::get('questions/{grade}/{subject}', [App\Http\Controllers\Admin\QuestionController::class, 'feed'])->whereNumber('grade');
    Route::get('session', [SyncController::class, 'session']);
    Route::get('push/key', [App\Http\Controllers\Api\PushController::class, 'key']);
    // «بستان الكفلاء» (/kafala/): public read-only data (no contact data), a pending pledge without an account, and the private certificate.
    Route::get('public/kafala', [App\Http\Controllers\Api\KafalaController::class, 'index']);
    Route::get('public/kafala/certificate/{token}', [App\Http\Controllers\Api\KafalaController::class, 'certificate'])->where('token', '[A-Za-z0-9]{32}')->middleware('throttle:30,1');
    Route::post('kafala', [App\Http\Controllers\Api\KafalaController::class, 'store'])->middleware('throttle:kafala');
    Route::middleware('auth')->group(function () {
        Route::post('push/subscribe', [App\Http\Controllers\Api\PushController::class, 'subscribe'])->middleware('throttle:20,1');
        Route::post('push/unsubscribe', [App\Http\Controllers\Api\PushController::class, 'unsubscribe']);
        Route::post('students', [SyncController::class, 'storeStudent']);
        Route::post('gift/seen', [SyncController::class, 'giftSeen'])->middleware('throttle:10,1');
        Route::get('students/{student}/progress', [SyncController::class, 'show']);
        Route::get('students/{student}/village', [SyncController::class, 'village']);
        Route::get('students/{student}/village/report', [SyncController::class, 'villageReport']);
        Route::get('students/{student}/village/project', [SyncController::class, 'villageProject']);
        Route::put('students/{student}/progress', [SyncController::class, 'update']);
        Route::post('students/{student}/import', [SyncController::class, 'import']);
        Route::post('students/{student}/answers', [SyncController::class, 'answers']);
        Route::post('students/{student}/pin', [SyncController::class, 'storePin'])->middleware('throttle:10,1');
        Route::post('students/{student}/pin/verify', [SyncController::class, 'verifyPin'])->middleware('throttle:30,1');
    });
});

// ---- Management panel (admin + teacher; some sections admin only) ----
Route::prefix('admin/manage')->middleware(['auth', 'can:access-admin'])->group(function () {
    Route::get('/', [Manage::class, 'dashboard'])->name('manage.dashboard');
    Route::get('students', [Manage::class, 'students'])->name('manage.students');
    Route::get('students/{student}', [Manage::class, 'student'])->name('manage.student');
    Route::get('students/{student}/report', [App\Http\Controllers\ReportController::class, 'staff'])->name('manage.student.report');
    Route::get('classes', [App\Http\Controllers\Admin\ClassroomController::class, 'index'])->name('manage.classes');
    Route::get('classes/{classroom}', [App\Http\Controllers\Admin\ClassroomController::class, 'show'])->name('manage.class');
    Route::get('classes/{classroom}/report', [App\Http\Controllers\Admin\ClassroomController::class, 'report'])->name('manage.class.report');
    Route::middleware('can:manage-site')->group(function () {
        Route::post('classes', [App\Http\Controllers\Admin\ClassroomController::class, 'store'])->name('manage.classes.store');
        Route::put('classes/{classroom}', [App\Http\Controllers\Admin\ClassroomController::class, 'update'])->name('manage.class.update');
        Route::delete('classes/{classroom}', [App\Http\Controllers\Admin\ClassroomController::class, 'destroy'])->name('manage.class.destroy');
        Route::post('classes/{classroom}/code', [App\Http\Controllers\Admin\ClassroomController::class, 'regenerate'])->name('manage.class.code');
        Route::post('classes/{classroom}/teachers', [App\Http\Controllers\Admin\ClassroomController::class, 'addTeacher'])->name('manage.class.teachers.add');
        Route::delete('classes/{classroom}/teachers/{user}', [App\Http\Controllers\Admin\ClassroomController::class, 'removeTeacher'])->name('manage.class.teachers.remove');
        Route::post('classes/{classroom}/students', [App\Http\Controllers\Admin\ClassroomController::class, 'addStudents'])->name('manage.class.students.add');
        Route::delete('classes/{classroom}/students/{student}', [App\Http\Controllers\Admin\ClassroomController::class, 'removeStudent'])->name('manage.class.students.remove');
        Route::put('students/{student}', [Manage::class, 'updateStudent'])->name('manage.student.update');
        Route::delete('students/{student}', [Manage::class, 'destroyStudent'])->name('manage.student.destroy');
        Route::get('users', [Manage::class, 'users'])->name('manage.users');
        Route::post('users/bulk', [Manage::class, 'bulkUsers'])->name('manage.users.bulk');
        Route::post('subscriptions/bulk', [Manage::class, 'bulkSubscriptions'])->name('manage.subscriptions.bulk');
        Route::get('users/{user}', [Manage::class, 'editUser'])->name('manage.user');
        Route::put('users/{user}', [Manage::class, 'updateUser'])->name('manage.user.update');
        Route::post('users/{user}/devices/revoke', [Manage::class, 'revokeDevices'])->name('manage.user.devices');
        Route::post('users/{user}/toggle', [Manage::class, 'toggleUser'])->name('manage.user.toggle');
        Route::delete('users/{user}', [Manage::class, 'destroyUser'])->name('manage.user.destroy');
        Route::post('users/{user}/password', [Manage::class, 'passwordUser'])->name('manage.user.password');
        Route::post('users/{user}/trial', [Manage::class, 'trialUser'])->name('manage.user.trial');
        Route::post('users/{user}/verify', [Manage::class, 'verifyUser'])->name('manage.user.verify');
        Route::get('mail', [Manage::class, 'mail'])->name('manage.mail');
        Route::put('mail', [Manage::class, 'updateMail'])->name('manage.mail.update');
        Route::post('mail/preview', [Manage::class, 'previewMail'])->name('manage.mail.preview');
        Route::get('seo', [App\Http\Controllers\Admin\SeoController::class, 'index'])->name('manage.seo');
        Route::put('seo', [App\Http\Controllers\Admin\SeoController::class, 'update'])->name('manage.seo.update');
        Route::post('seo/apply', [App\Http\Controllers\Admin\SeoController::class, 'apply'])->name('manage.seo.apply');
        Route::get('questions', [App\Http\Controllers\Admin\QuestionController::class, 'index'])->name('manage.questions');
        Route::get('questions/new', [App\Http\Controllers\Admin\QuestionController::class, 'create'])->name('manage.questions.create');
        Route::post('questions', [App\Http\Controllers\Admin\QuestionController::class, 'store'])->name('manage.questions.store');
        Route::post('questions/mode', [App\Http\Controllers\Admin\QuestionController::class, 'mode'])->name('manage.questions.mode');
        Route::get('questions/{question}', [App\Http\Controllers\Admin\QuestionController::class, 'edit'])->whereNumber('question')->name('manage.questions.edit');
        Route::put('questions/{question}', [App\Http\Controllers\Admin\QuestionController::class, 'update'])->whereNumber('question')->name('manage.questions.update');
        Route::post('questions/{question}/toggle', [App\Http\Controllers\Admin\QuestionController::class, 'toggle'])->whereNumber('question')->name('manage.questions.toggle');
        Route::delete('questions/{question}', [App\Http\Controllers\Admin\QuestionController::class, 'destroy'])->whereNumber('question')->name('manage.questions.destroy');
        Route::get('media', [App\Http\Controllers\Admin\MediaController::class, 'index'])->name('manage.media');
        Route::get('media/list', [App\Http\Controllers\Admin\MediaController::class, 'list'])->name('manage.media.list');
        Route::get('media/usage', [App\Http\Controllers\Admin\MediaController::class, 'usage'])->name('manage.media.usage');
        Route::post('media', [App\Http\Controllers\Admin\MediaController::class, 'upload'])->name('manage.media.upload');
        Route::post('media/replace', [App\Http\Controllers\Admin\MediaController::class, 'replace'])->name('manage.media.replace');
        Route::post('media/restore', [App\Http\Controllers\Admin\MediaController::class, 'restore'])->name('manage.media.restore');
        Route::post('media/refresh', [App\Http\Controllers\Admin\MediaController::class, 'refresh'])->name('manage.media.refresh');
        Route::post('mail/test', [Manage::class, 'testMail'])->middleware('throttle:10,1')->name('manage.mail.test');
        Route::post('users/{user}/grant', [Manage::class, 'grantSubscription'])->name('manage.user.grant');
        Route::get('subscriptions', [Manage::class, 'subscriptions'])->name('manage.subscriptions');
        Route::post('subscriptions/{subscription}/activate', [Manage::class, 'activateSubscription'])->name('manage.subscription.activate');
        Route::post('subscriptions/{subscription}/cancel', [Manage::class, 'cancelSubscription'])->name('manage.subscription.cancel');
        Route::get('settings', [Manage::class, 'settings'])->name('manage.settings');
        Route::put('settings', [Manage::class, 'updateSettings'])->name('manage.settings.update');
        Route::get('activity', [Manage::class, 'activity'])->name('manage.activity');
        Route::get('schools', [App\Http\Controllers\Admin\SchoolAdminController::class, 'index'])->name('manage.schools');
        Route::post('schools', [App\Http\Controllers\Admin\SchoolAdminController::class, 'store'])->name('manage.schools.store');
        Route::post('schools/{school:id}', [App\Http\Controllers\Admin\SchoolAdminController::class, 'update'])->name('manage.schools.update');
        Route::get('live', [App\Http\Controllers\Admin\LiveController::class, 'index'])->name('manage.live');
        Route::get('live/online', [App\Http\Controllers\Admin\LiveController::class, 'online'])->middleware('throttle:60,1')->name('manage.live.online');
        Route::get('funnel', [App\Http\Controllers\Admin\FunnelController::class, 'index'])->name('manage.funnel');
        Route::get('funnel/families/{user}', [App\Http\Controllers\Admin\FunnelController::class, 'family'])->whereNumber('user')->name('manage.funnel.family');
        $p = App\Http\Controllers\Admin\ProblemAdminController::class;
        Route::get('problems', [$p, 'index'])->name('manage.problems');
        Route::get('problems/errors', [$p, 'errors'])->name('manage.problems.errors');
        Route::post('problems/errors/{group}', [$p, 'updateError'])->whereNumber('group')->name('manage.problems.error');
        Route::get('problems/{report}/image', [$p, 'image'])->whereNumber('report')->name('manage.problems.image');
        Route::post('problems/{report}', [$p, 'update'])->whereNumber('report')->name('manage.problems.update');
        Route::delete('problems/{report}', [$p, 'destroy'])->whereNumber('report')->name('manage.problems.destroy');
        $c = App\Http\Controllers\Admin\LiveContentController::class;
        Route::get('lessons', [$c, 'index'])->name('manage.lessons');
        Route::post('lessons/{subject}', [$c, 'publish'])->name('manage.lessons.publish');
        Route::post('lessons/{subject}/original', [$c, 'original'])->name('manage.lessons.original');
        Route::post('lessons/{subject}/rewrite', [$c, 'rewrite'])->name('manage.lessons.rewrite');
        Route::post('lessons/{subject}/releases/{release}', [$c, 'restore'])->whereNumber('release')->name('manage.lessons.restore');
        Route::get('lessons/{subject}/add', [$c, 'add'])->name('manage.lessons.add');
        Route::post('lessons/{subject}/add', [$c, 'create'])->name('manage.lessons.create');
        Route::get('lessons/{subject}/play', [$c, 'addPlay'])->name('manage.lessons.play-add');
        Route::post('lessons/{subject}/play', [$c, 'createPlay'])->name('manage.lessons.play-create');
        Route::post('lessons/{subject}/play/{lesson}', [$c, 'hidePlay'])->name('manage.lessons.play-hide');
        Route::post('lessons/{subject}/units/{unit}', [$c, 'rename'])->name('manage.lessons.rename');
        Route::post('lessons/{subject}/discard/{lesson}', [$c, 'discard'])->name('manage.lessons.discard');
        $c = App\Http\Controllers\Admin\LessonEditorController::class;
        Route::get('lessons/{subject}/edit/{lesson}', [$c, 'edit'])->name('manage.lessons.edit');
        Route::post('lessons/{subject}/edit/{lesson}', [$c, 'save'])->name('manage.lessons.save');
        Route::get('lessons/{subject}/edit/{lesson}/compare', [$c, 'compare'])->name('manage.lessons.compare');
        Route::post('lessons/{subject}/edit/{lesson}/media', [$c, 'media'])->middleware('throttle:60,1')->name('manage.lessons.media');
        Route::post('lessons/{subject}/edit/{lesson}/take', [$c, 'take'])->name('manage.lessons.take');
        Route::post('lessons/{subject}/edit/{lesson}/publish', [$c, 'publish'])->name('manage.lessons.publish-one');
        Route::get('try/{version}/{path}', [$c, 'try'])->whereNumber('version')->where('path', '.+')->name('manage.lessons.try');
        $c = App\Http\Controllers\Admin\ReviewAdminController::class;
        Route::post('lessons/{subject}/edit/{lesson}/submit', [$c, 'submit'])->name('manage.lessons.submit');
        Route::get('reviews', [$c, 'index'])->name('manage.reviews');
        Route::post('reviews/invite', [$c, 'invite'])->middleware('throttle:20,1')->name('manage.reviews.invite');
        Route::post('reviews/reviewers/{user}', [$c, 'assign'])->whereNumber('user')->name('manage.reviews.assign');
        Route::post('reviews/reviewers/{user}/link', [$c, 'link'])->whereNumber('user')->middleware('throttle:20,1')->name('manage.reviews.link');
        Route::post('reviews/notes/{comment}', [$c, 'resolve'])->whereNumber('comment')->name('manage.reviews.resolve');
        $k = App\Http\Controllers\Admin\KafalaAdminController::class;
        Route::get('kafala', [$k, 'index'])->name('manage.kafala');
        Route::get('kafala/export', [$k, 'export'])->name('manage.kafala.export');
        Route::post('kafala/{pledge}/confirm', [$k, 'confirm'])->whereNumber('pledge')->name('manage.kafala.confirm');
        Route::post('kafala/{pledge}/allocate', [$k, 'allocate'])->whereNumber('pledge')->name('manage.kafala.allocate');
        Route::post('kafala/{pledge}/reject', [$k, 'reject'])->whereNumber('pledge')->name('manage.kafala.reject');
        Route::post('kafala/{pledge}/message', [$k, 'message'])->whereNumber('pledge')->name('manage.kafala.message');
        Route::get('export/{type}', [Manage::class, 'export'])->name('manage.export');
    });
});

// ---- Review of the lessons (reviewers in their own subjects, admins in all). No students here. ----
Route::prefix('admin/review')->middleware(['auth', 'can:review-lessons'])->group(function () {
    $c = App\Http\Controllers\Review\ReviewController::class;
    Route::get('/', [$c, 'index'])->name('review.home');
    Route::get('try/{version}/{path}', [$c, 'try'])->whereNumber('version')->where('path', '.+')->name('review.try');
    Route::get('{subject}/{lesson}', [$c, 'show'])->name('review.lesson');
    Route::post('{subject}/{lesson}', [$c, 'store'])->middleware('throttle:60,1')->name('review.store');
});

Route::post('/logout', [AuthenticatedSessionController::class, 'destroy'])
    ->middleware('auth')
    ->name('logout');

// One-time setup (disabled unless SETUP_TOKEN has 32+ chars). See DEPLOY-AR.md.
// Stateless: no session/cookies, so it works before the sessions table exists.
Route::withoutMiddleware([
    Illuminate\Session\Middleware\StartSession::class,
    Illuminate\View\Middleware\ShareErrorsFromSession::class,
    Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class,
    Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse::class,
    Illuminate\Cookie\Middleware\EncryptCookies::class,
])->group(function () {
    Route::post('/setup/migrate', [App\Http\Controllers\SetupController::class, 'migrate']);
    Route::post('/setup/install', [App\Http\Controllers\SetupController::class, 'install']);
    Route::post('/setup/admin', [App\Http\Controllers\SetupController::class, 'admin']);
});

// ---- Schools (phase 1): branded login /s/{slug} + school panel. Strict isolation is enforced in the controller. ----
Route::prefix('s/{school}')->where(['school' => '[a-z0-9-]+'])->group(function () {
    $c = App\Http\Controllers\School\SchoolController::class;
    Route::get('/', [$c, 'login'])->name('school.login');
    Route::get('logo', [$c, 'logo'])->name('school.logo');
    Route::get('sections/{section}/names', [$c, 'names'])->whereNumber('section')->middleware('throttle:60,1')->name('school.names');
    Route::post('child', [$c, 'child'])->middleware('throttle:30,1')->name('school.child');
    Route::post('staff', [$c, 'staffLogin'])->middleware('throttle:20,1')->name('school.staff');
    Route::post('logout', [$c, 'logout'])->name('school.logout');
    Route::get('panel', [$c, 'panel'])->name('school.panel');
    Route::post('panel/sections', [$c, 'storeSection'])->name('school.sections.store');
    Route::post('panel/teachers', [$c, 'storeTeacher'])->name('school.teachers.store');
    Route::get('panel/sections/{section}', [$c, 'section'])->whereNumber('section')->name('school.section');
    Route::post('panel/sections/{section}/students', [$c, 'storeStudents'])->whereNumber('section')->middleware('throttle:30,1')->name('school.students.store');
    Route::get('panel/sections/{section}/cards', [$c, 'cards'])->whereNumber('section')->name('school.cards');
    Route::get('panel/sections/{section}/report', [$c, 'report'])->whereNumber('section')->name('school.report');
    Route::get('panel/students/{student}', [$c, 'student'])->whereNumber('student')->name('school.student');
    Route::post('panel/sections/{section}/code', [$c, 'rotateCode'])->whereNumber('section')->name('school.code');
    Route::post('panel/students/{student}/kick', [$c, 'kick'])->whereNumber('student')->middleware('throttle:60,1')->name('school.kick');
    Route::post('panel/students/{student}/archive', [$c, 'archive'])->whereNumber('student')->middleware('throttle:60,1')->name('school.archive');
    Route::post('panel/students/{student}/restore', [$c, 'restore'])->whereNumber('student')->middleware('throttle:60,1')->name('school.restore');
    Route::post('panel/students/{student}/unlock', [$c, 'unlock'])->whereNumber('student')->middleware('throttle:60,1')->name('school.unlock');
    Route::post('panel/students/{student}/pin', [$c, 'resetPin'])->whereNumber('student')->middleware('throttle:60,1')->name('school.pin');
    // Phase 3: homework, quizzes, manager overview, monthly reports.
    $t = App\Http\Controllers\School\SchoolTaskController::class;
    Route::get('panel/sections/{section}/tasks', [$t, 'tasks'])->whereNumber('section')->name('school.tasks');
    Route::get('panel/sections/{section}/bank/{code}', [$t, 'bank'])->whereNumber('section')->where('code', 'g[1-8]-[a-z]+')->name('school.bank');
    Route::post('panel/sections/{section}/homework', [$t, 'storeHomework'])->whereNumber('section')->middleware('throttle:30,1')->name('school.homework.store');
    Route::get('panel/sections/{section}/homework/{hw}', [$t, 'homework'])->whereNumber(['section', 'hw'])->name('school.homework');
    Route::post('panel/sections/{section}/homework/{hw}/delete', [$t, 'deleteHomework'])->whereNumber(['section', 'hw'])->name('school.homework.delete');
    Route::get('panel/sections/{section}/quizzes/new', [$t, 'newQuiz'])->whereNumber('section')->name('school.quiz.new');
    Route::post('panel/sections/{section}/quizzes', [$t, 'storeQuiz'])->whereNumber('section')->middleware('throttle:30,1')->name('school.quiz.store');
    Route::post('panel/sections/{section}/quizzes/preview', [$t, 'previewQuiz'])->whereNumber('section')->middleware('throttle:60,1')->name('school.quiz.preview');
    Route::post('panel/sections/{section}/quiz-media', [$t, 'uploadMedia'])->whereNumber('section')->middleware('throttle:60,1')->name('school.media.upload');
    Route::get('media/{name}', [$t, 'media'])->where('name', '[a-f0-9]{32}\\.webp')->name('school.media');
    Route::get('panel/sections/{section}/quizzes/{quiz}', [$t, 'quiz'])->whereNumber(['section', 'quiz'])->name('school.quiz');
    Route::get('panel/sections/{section}/quizzes/{quiz}/attempts/{attempt}', [$t, 'attempt'])->whereNumber(['section', 'quiz', 'attempt'])->name('school.attempt');
    Route::post('panel/sections/{section}/quizzes/{quiz}/delete', [$t, 'deleteQuiz'])->whereNumber(['section', 'quiz'])->name('school.quiz.delete');
    Route::get('panel/overview', [$t, 'overview'])->name('school.overview');
    Route::get('panel/monthly', [$t, 'monthly'])->name('school.monthly');
    Route::get('panel/students/{student}/family', [$t, 'family'])->whereNumber('student')->name('school.family');
    // Phase 4: motivation (effort only).
    $mo = App\Http\Controllers\School\SchoolMotivationController::class;
    Route::get('panel/sections/{section}/honor', [$mo, 'honor'])->whereNumber('section')->name('school.honor');
    Route::get('panel/sections/{section}/certificates', [$mo, 'certificates'])->whereNumber('section')->name('school.certs');
    Route::get('panel/challenges', [$mo, 'challenges'])->name('school.challenges');
    Route::post('panel/challenges', [$mo, 'storeChallenge'])->middleware('throttle:20,1')->name('school.challenges.store');
    Route::post('panel/challenges/{challenge}/delete', [$mo, 'deleteChallenge'])->whereNumber('challenge')->name('school.challenges.delete');
    Route::get('me', [$t, 'me'])->name('school.me');
    Route::get('me.json', [$t, 'meJson'])->middleware('throttle:120,1')->name('school.me.json');
    Route::get('me/quiz/{quiz}', [$t, 'take'])->whereNumber('quiz')->name('school.take');
    Route::post('me/quiz/{quiz}/start', [$t, 'begin'])->whereNumber('quiz')->middleware('throttle:20,1')->name('school.begin');
    Route::post('me/quiz/{quiz}/save', [$t, 'save'])->whereNumber('quiz')->middleware('throttle:240,1')->name('school.save');
    Route::post('me/quiz/{quiz}/tab', [$t, 'tab'])->whereNumber('quiz')->middleware('throttle:120,1')->name('school.tab');
    Route::post('me/quiz/{quiz}/submit', [$t, 'submit'])->whereNumber('quiz')->middleware('throttle:20,1')->name('school.submit');
    Route::get('me/quiz/{quiz}/result', [$t, 'myAttempt'])->whereNumber('quiz')->name('school.result');
});
