<?php

namespace Tests\Feature;

use App\Http\Middleware\RedirectLegacyPublicUrls;
use App\Models\User;
use App\Support\MailCenter;
use App\Support\PublicUrls;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class PublicUrlsTest extends TestCase
{
    use RefreshDatabase;

    private function enableProductionUrls(): void
    {
        config(['app.url' => 'https://bustankids.com/admin-api']);
        URL::forceRootUrl('https://bustankids.com/admin-api');
        PublicUrls::boot();
    }

    public function test_public_routes_drop_the_admin_api_prefix_and_admin_stays(): void
    {
        $this->enableProductionUrls();

        $this->assertSame('https://bustankids.com/account/register', route('account.register'));
        $this->assertSame('https://bustankids.com/account/login', route('account.login'));
        $this->assertSame('https://bustankids.com/account', route('account.home'));
        $this->assertSame('https://bustankids.com/account/subscribe', route('account.subscribe'));
        $this->assertSame('https://bustankids.com/account/forgot-password', route('account.password.request'));
        $this->assertSame('https://bustankids.com/admin-api/account/google/callback', route('account.google.callback'));
        $this->assertSame('https://bustankids.com/teacher/login', route('login'));
        $this->assertSame('https://bustankids.com/admin-api/admin', route('admin.index'));
        $this->assertStringStartsWith('https://bustankids.com/admin-api/admin/manage', route('manage.dashboard'));
        $this->assertSame('/', config('session.path'));
    }

    public function test_welcome_and_verify_links_use_clean_urls(): void
    {
        $this->enableProductionUrls();
        $this->assertSame('https://bustankids.com/account', MailCenter::welcomeLink());
        $user = User::factory()->create();
        $verify = MailCenter::verifyUrl($user);
        $this->assertStringStartsWith('https://bustankids.com/account/verify/', $verify);
        $this->assertStringNotContainsString('/admin-api/', $verify);
        $reset = MailCenter::resetUrl($user, 'tok-test');
        $this->assertStringStartsWith('https://bustankids.com/account/reset-password/', $reset);
        $this->assertStringNotContainsString('/admin-api/', $reset);
    }

    public function test_legacy_get_redirects_and_post_and_google_callback_do_not(): void
    {
        $this->enableProductionUrls();
        $mw = $this->app->make(RedirectLegacyPublicUrls::class);
        $next = fn () => response('ok', 200);

        $login = $this->legacyRequest('GET', 'https://bustankids.com/admin-api/account/login');
        $this->assertTrue(PublicUrls::shouldRedirectLegacy($login));
        $this->assertSame('https://bustankids.com/account/login', PublicUrls::legacyRedirectTarget($login));
        $this->assertSame(301, $mw->handle($login, $next)->getStatusCode());
        $this->assertSame('https://bustankids.com/account/login', $mw->handle($login, $next)->headers->get('Location'));

        $reg = $this->legacyRequest('GET', 'https://bustankids.com/admin-api/account/register?return=/g1/');
        $this->assertSame('https://bustankids.com/account/register?return=%2Fg1%2F', PublicUrls::legacyRedirectTarget($reg));
        $this->assertSame(301, $mw->handle($reg, $next)->getStatusCode());

        $teacher = $this->legacyRequest('GET', 'https://bustankids.com/admin-api/login');
        $this->assertSame('https://bustankids.com/teacher/login', PublicUrls::legacyRedirectTarget($teacher));
        $this->assertSame(301, $mw->handle($teacher, $next)->getStatusCode());

        $school = $this->legacyRequest('GET', 'https://bustankids.com/admin-api/s/demo');
        $this->assertSame('https://bustankids.com/s/demo', PublicUrls::legacyRedirectTarget($school));

        $post = $this->legacyRequest('POST', 'https://bustankids.com/admin-api/account/login');
        $this->assertFalse(PublicUrls::shouldRedirectLegacy($post));
        $this->assertSame(200, $mw->handle($post, $next)->getStatusCode());

        $cb = $this->legacyRequest('GET', 'https://bustankids.com/admin-api/account/google/callback?code=c&state=s');
        $this->assertFalse(PublicUrls::shouldRedirectLegacy($cb));
        $this->assertSame(200, $mw->handle($cb, $next)->getStatusCode());

        $clean = Request::create('https://bustankids.com/account/login', 'GET');
        $clean->server->set('SCRIPT_NAME', '/admin-api/index.php');
        $clean->server->set('REDIRECT_BUSTAN_CLEAN', '1');
        $this->assertFalse(PublicUrls::shouldRedirectLegacy($clean));
    }

    public function test_clean_request_is_not_redirected(): void
    {
        $this->get('/account/login')->assertOk();
        $this->get('/teacher/login')->assertOk();
    }

    /** The panel is under /admin-api; both sign-in pages answer from an address without it. */
    public function test_signing_in_goes_to_the_panels_full_address(): void
    {
        $this->enableProductionUrls();
        foreach (['admin' => '/admin/manage', 'reviewer' => '/admin/review'] as $role => $home) {
            $user = User::factory()->create(['password' => 'secret-1234']);
            $user->setRole($role);
            $user->save();
            foreach (['/account/login', '/teacher/login'] as $form) {
                $this->post('https://bustankids.com'.$form, ['email' => $user->email, 'password' => 'secret-1234'])->assertRedirect('https://bustankids.com/admin-api'.$home);
                \Illuminate\Support\Facades\Auth::logout();
            }
        }
    }

    public function test_signed_verify_link_works_on_the_clean_url(): void
    {
        $this->enableProductionUrls();
        $user = User::factory()->create(['email_verified_at' => null]);
        $link = MailCenter::verifyUrl($user);
        $this->get($link)->assertRedirect();
        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_legacy_signed_verify_link_still_works(): void
    {
        $this->enableProductionUrls();
        $user = User::factory()->create(['email_verified_at' => null]);
        $path = '/account/verify/'.$user->id.'/'.sha1($user->email);
        $expires = now()->addDay()->getTimestamp();
        $signed = 'https://bustankids.com/admin-api'.$path.'?expires='.$expires;
        $signed .= '&signature='.hash_hmac('sha256', $signed, (string) config('app.key'));
        // Families now land on the clean path; the signature from older emails still has /admin-api.
        $this->get('https://bustankids.com'.$path.'?'.parse_url($signed, PHP_URL_QUERY))->assertRedirect();
        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_publicize_rewrites_stored_links_but_keeps_the_google_callback(): void
    {
        $this->assertSame(
            'https://bustankids.com/account/register',
            PublicUrls::publicize('https://bustankids.com/admin-api/account/register')
        );
        $this->assertSame(
            'https://bustankids.com/admin-api/account/google/callback',
            PublicUrls::publicize('https://bustankids.com/admin-api/account/google/callback')
        );
        $this->assertSame('/s/demo', PublicUrls::publicize('/admin-api/s/demo'));
    }

    private function legacyRequest(string $method, string $url): Request
    {
        $request = Request::create($url, $method);
        $request->server->set('SCRIPT_NAME', '/admin-api/index.php');
        $request->headers->set('HOST', 'bustankids.com');

        return $request;
    }
}
