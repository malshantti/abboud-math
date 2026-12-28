<?php

use App\Http\Middleware\PrivateAdminResponse;
use App\Http\Middleware\RedirectLegacyPublicUrls;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->trimStrings(except: [fn (Request $request) => $request->is('admin/api/*')]);
        $middleware->convertEmptyStringsToNull(except: [fn (Request $request) => $request->is('admin/api/*')]);
        $middleware->web(prepend: [PrivateAdminResponse::class, App\Http\Middleware\LatinDigits::class], append: [RedirectLegacyPublicUrls::class, App\Http\Middleware\LogoutDisabledUsers::class, App\Http\Middleware\SchoolSessionGuard::class, App\Http\Middleware\SingleDevice::class, App\Http\Middleware\StudentMaintenance::class, App\Http\Middleware\FunnelFormErrors::class]);
        // Journey log: the beacon has no CSRF token; the visitor id cookies are written by the site's JS (not encrypted).
        // «أبلغ عن مشكلة» and the automatic errors come from the same static pages (offline reports are sent later, when a token would be stale).
        // «بستان الكفلاء» form: no account and no session, protected by a honeypot, a signed timing token and a rate limit instead.
        $middleware->validateCsrfTokens(except: ['api/t', 'api/kafala', 'api/report', 'api/err']);
        $middleware->encryptCookies(except: ['bk_vid', 'bk_src']);
        $middleware->redirectGuestsTo(fn (Request $r) => $r->is('api/*') ? null : ($r->is('admin', 'admin/*') ? route('login') : route('account.login')));
        $middleware->redirectUsersTo(fn (Request $r) => \App\Support\Landing::isStaff($r->user()) ? route('manage.dashboard') : ($r->user()?->isReviewer() ? route('review.home') : route('account.home')));
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // Server errors also appear in «البلاغات»; the normal log is unchanged.
        $exceptions->report(function (Throwable $e) {
            App\Support\Problems::server($e);
        });
        // A signed-in non-staff user (parent) who opens an admin URL goes to their account instead of the bare 403.
        $exceptions->render(function (Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException $e, Request $r) {
            $user = $r->user();
            if ($user && ! $r->expectsJson() && $r->isMethod('GET') && $r->is('admin', 'admin/*') && ! $r->is('admin/api/*', 'admin/assets/*') && ! App\Support\Landing::isStaff($user)) {
                return redirect()->route($user->isReviewer() && ! $user->isDisabled() && ! $r->is('admin/review*') ? 'review.home' : 'account.home');
            }
        });
    })->create();
