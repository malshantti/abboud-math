<?php

namespace App\Support;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Routing\UrlGenerator;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/** Generates clean public URLs while keeping admin/API (and the Google callback) under /admin-api. */
class PublicUrlGenerator extends UrlGenerator
{
    public function to($path, $extra = [], $secure = null)
    {
        return PublicUrls::rewriteGenerated(parent::to($path, $extra, $secure));
    }

    public function toRoute($route, $parameters, $absolute)
    {
        return PublicUrls::rewriteGenerated(parent::toRoute($route, $parameters, $absolute), $route->getName());
    }

    /**
     * Accept signatures issued for either the clean public URL or the legacy
     * /admin-api URL, so older verification/reset emails keep working.
     */
    public function hasCorrectSignature(Request $request, $absolute = true, Closure|array $ignoreQuery = [])
    {
        if (parent::hasCorrectSignature($request, $absolute, $ignoreQuery)) {
            return true;
        }
        if (! $absolute || ! PublicUrls::enabled()) {
            return false;
        }

        $host = $request->getSchemeAndHttpHost();
        $path = $request->getPathInfo();
        $candidates = array_unique([
            rtrim($host.$path, '/'),
            rtrim($host.PublicUrls::MOUNT.$path, '/'),
        ]);
        foreach ($candidates as $url) {
            if ($this->signatureMatches($request, $url, $ignoreQuery)) {
                return true;
            }
        }

        return false;
    }

    private function signatureMatches(Request $request, string $url, Closure|array $ignoreQuery): bool
    {
        $queryString = (new Collection(explode('&', (string) $request->server->get('QUERY_STRING'))))
            ->reject(function ($parameter) use ($ignoreQuery) {
                $parameter = Str::before($parameter, '=');
                if ($parameter === 'signature') {
                    return true;
                }
                if ($ignoreQuery instanceof Closure) {
                    return $ignoreQuery($parameter);
                }

                return in_array($parameter, $ignoreQuery);
            })
            ->join('&');

        $original = rtrim($url.'?'.$queryString, '?');
        $keys = call_user_func($this->keyResolver);
        $keys = is_array($keys) ? $keys : [$keys];
        $signature = $request->query('signature');
        if (! is_string($signature)) {
            return false;
        }
        foreach ($keys as $key) {
            if (hash_equals(hash_hmac('sha256', $original, (string) $key), $signature)) {
                return true;
            }
        }

        return false;
    }
}
