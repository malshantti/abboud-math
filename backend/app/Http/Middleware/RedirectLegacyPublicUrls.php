<?php

namespace App\Http\Middleware;

use App\Support\PublicUrls;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** GET/HEAD /admin-api/account/... (and other public pages) → the clean URL. POST and the Google callback stay put. */
class RedirectLegacyPublicUrls
{
    public function handle(Request $request, Closure $next): Response
    {
        if (PublicUrls::shouldRedirectLegacy($request)) {
            return redirect()->to(PublicUrls::legacyRedirectTarget($request), 301);
        }

        return $next($request);
    }
}
