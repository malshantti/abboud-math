<?php

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Public family/school pages live at the site root (/account, /s/...), while the
 * Laravel app stays mounted at /admin-api. APP_URL and .env are left unchanged.
 * Enabled only when APP_URL's path is /admin-api (production).
 */
class PublicUrls
{
    public const MOUNT = '/admin-api';

    /** @var list<string> path prefixes served (and linked) without the mount. */
    public const PUBLIC_PREFIXES = ['/account', '/report', '/password-reset', '/brand', '/teacher'];

    public static function enabled(): bool
    {
        $path = rtrim((string) parse_url((string) config('app.url'), PHP_URL_PATH), '/');

        return $path === self::MOUNT;
    }

    public static function boot(): void
    {
        if (! self::enabled()) {
            return;
        }
        // Cookies must be sent to /account and /s as well as /admin-api. Overridden
        // in code so production .env can stay untouched (SESSION_PATH=/admin-api).
        config(['session.path' => '/']);
        if (str_starts_with(self::siteRoot(), 'https://')) {
            \Illuminate\Support\Facades\URL::forceHttps();
        }
    }

    public static function siteRoot(): string
    {
        $url = rtrim((string) config('app.url'), '/');
        if (str_ends_with($url, self::MOUNT)) {
            return substr($url, 0, -strlen(self::MOUNT));
        }

        return $url !== '' ? $url : 'https://bustankids.com';
    }

    public static function isPublicPath(string $path): bool
    {
        $path = '/'.ltrim($path, '/');
        foreach (self::PUBLIC_PREFIXES as $prefix) {
            if ($path === $prefix || str_starts_with($path, $prefix.'/')) {
                return true;
            }
        }

        return (bool) preg_match('#^/s/[a-z0-9-]+(/|$)#', $path);
    }

    public static function isGoogleCallbackPath(string $path): bool
    {
        $path = '/'.ltrim(explode('?', $path)[0], '/');

        return (bool) preg_match('#^/account/google/callback/?$#', $path);
    }

    public static function isTeacherLoginPath(string $path): bool
    {
        $path = '/'.ltrim(explode('?', $path)[0], '/');

        return $path === '/login' || $path === '/teacher/login';
    }

    /** True when Apache/LiteSpeed internally rewrote a clean public URL into /admin-api. */
    public static function cameFromCleanRewrite(Request $request): bool
    {
        foreach (['BUSTAN_CLEAN', 'REDIRECT_BUSTAN_CLEAN'] as $key) {
            $v = $request->server->get($key);
            if ($v !== null && $v !== '' && $v !== '0') {
                return true;
            }
        }

        $uri = parse_url((string) $request->server->get('REQUEST_URI'), PHP_URL_PATH) ?: '';

        return self::isPublicPath($uri) || $uri === '/teacher/login' || $uri === '/teacher/login/';
    }

    /**
     * Path the visitor originally asked for, including the /admin-api prefix when
     * they used a legacy bookmark. Falls back to base URL + path info.
     */
    public static function originalPath(Request $request): string
    {
        $uri = parse_url((string) $request->server->get('REQUEST_URI'), PHP_URL_PATH) ?: '';
        if ($uri !== '') {
            return $uri;
        }

        return rtrim($request->getBaseUrl(), '/').$request->getPathInfo();
    }

    public static function shouldRedirectLegacy(Request $request): bool
    {
        if (! self::enabled() || ! $request->isMethodSafe() || self::cameFromCleanRewrite($request)) {
            return false;
        }
        $path = self::originalPath($request);
        if (! str_starts_with($path, self::MOUNT.'/') && $path !== self::MOUNT) {
            return false;
        }
        $rest = substr($path, strlen(self::MOUNT)) ?: '/';
        if (self::isGoogleCallbackPath($rest)) {
            return false;
        }
        if ($rest === '/login' || $rest === '/login/') {
            return true;
        }

        return self::isPublicPath($rest);
    }

    public static function legacyRedirectTarget(Request $request): string
    {
        $path = self::originalPath($request);
        $rest = substr($path, strlen(self::MOUNT)) ?: '/';
        if ($rest === '/login' || $rest === '/login/') {
            $rest = '/teacher/login';
        }
        $target = self::siteRoot().$rest;
        $query = $request->getQueryString();

        return $query ? $target.'?'.$query : $target;
    }

    /**
     * Rewrite a generated URL so families see a clean path. Leaves API, admin,
     * setup, and the registered Google callback on /admin-api.
     */
    public static function rewriteGenerated(string $url, ?string $routeName = null): string
    {
        if (! self::enabled() || $url === '') {
            return $url;
        }
        if ($routeName === 'account.google.callback') {
            return $url;
        }
        if (in_array($routeName, ['login', 'login.store'], true)) {
            $query = parse_url($url, PHP_URL_QUERY);

            return self::siteRoot().'/teacher/login'.($query ? '?'.$query : '');
        }

        return self::publicize($url);
    }

    /** Turn a stored or hardcoded /admin-api public link into its clean equivalent. */
    public static function publicize(string $url): string
    {
        if ($url === '') {
            return '';
        }
        $url = preg_replace('#(/admin-api/account/google/callback)(?=/|$|\?)#', '___GCB___', $url) ?? $url;
        $url = preg_replace('#((?:https?://[^/]+)?)'.preg_quote(self::MOUNT, '#').'/(account|s|report|password-reset|brand)(/|\?|$)#', '$1/$2$3', $url) ?? $url;
        $url = preg_replace('#((?:https?://[^/]+)?)'.preg_quote(self::MOUNT, '#').'/login(/|\?|$)#', '$1/teacher/login$2', $url) ?? $url;
        $url = str_replace('___GCB___', '/admin-api/account/google/callback', $url);

        return $url;
    }
}
