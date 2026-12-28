<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** Where a signed-in user belongs: staff go to the management panel, everyone else to their account. */
class Landing
{
    public static function isStaff(?User $user): bool
    {
        return $user !== null && Gate::forUser($user)->allows('access-admin');
    }

    public static function home(?User $user): string
    {
        if ($user && $user->isSchoolStaff() && $user->school) {
            return route('school.panel', $user->school->slug, absolute: false);
        }
        if ($user && $user->role === 'school') {
            return MailCenter::siteUrl().'login.html?sync=1'; // a school student goes straight to the lessons
        }
        if ($user && $user->isReviewer()) {
            return self::panel('review.home');
        }

        return self::isStaff($user) ? self::panel('manage.dashboard') : route('account.home', absolute: false);
    }

    /** The panel stays under /admin-api, and a sign-in form answers from an address without it (/account/login, /teacher/login). */
    private static function panel(string $name): string
    {
        $path = route($name, absolute: false);

        return PublicUrls::enabled() ? PublicUrls::siteRoot().PublicUrls::MOUNT.\Illuminate\Support\Str::after($path, PublicUrls::MOUNT) : $path;
    }

    /** True when a URL points at the admin area or the admin login, relative to the app base (e.g. /admin-api). */
    public static function isAdminUrl(Request $request, string $url): bool
    {
        $path = parse_url($url, PHP_URL_PATH) ?? '';
        $base = rtrim($request->getBaseUrl(), '/');
        if ($base !== '' && str_starts_with($path, $base)) {
            $path = substr($path, strlen($base));
        }
        $path = '/'.ltrim($path, '/');

        return (bool) preg_match('#^/(admin|login)(/|$)#i', $path);
    }

    /** Drop a remembered admin URL for a non-staff user so they never land on an admin 403 page. */
    public static function scrubIntended(Request $request): void
    {
        $intended = $request->session()->get('url.intended');
        $u = $request->user();
        if (is_string($intended) && ! self::isStaff($u) && self::isAdminUrl($request, $intended) && ! ($u?->isReviewer() && str_contains((string) parse_url($intended, PHP_URL_PATH), '/admin/review'))) {
            $request->session()->forget('url.intended');
        }
    }
}
