<?php

namespace App\Support;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response;
use RuntimeException;

/**
 * «جرّب كطالب»: the subject's own page as it is on the site, with one version of one lesson in it. Every file still comes from
 * the site; only the page itself and the file of published lessons are answered here. public/ui/lesson-preview.js, which runs
 * before everything else in the page, gives it an empty memory of its own and keeps it from talking to the server.
 */
class LessonPreview
{
    /** Pages of other places are not part of a preview. */
    public const PAGE = 'index.html';

    public static function dir(string $subject): string
    {
        return str_replace('-', '/', $subject).'/';
    }

    /** What the preview at this address answers. $route: the name of the route it is shown under; who may see it is decided there. */
    public static function answer(object $l, int $version, string $path, string $route): Response|RedirectResponse
    {
        $subject = $l->subject_key;
        $dir = self::dir($subject);
        $path = self::resolve($path);
        if ($path === rtrim($dir, '/')) {
            return redirect()->route($route, ['version' => $version, 'path' => $dir.self::PAGE]);
        }
        if ($path === LiveContent::path($subject)) {
            try {
                return response(LiveContent::preview($subject, $l->local_id, $version), 200, ['Content-Type' => 'text/javascript; charset=utf-8']);
            } catch (RuntimeException $e) {
                abort(404);
            }
        }
        if ($path === $dir.self::PAGE) {
            $html = self::html($l, trim((LiveContent::title($version) ?? $l->title).' (النسخة '.Ar::num(LessonDrafts::version($l, $version)->no).')'));

            return $html === null ? abort(404) : response($html, 200, ['Content-Type' => 'text/html; charset=utf-8']);
        }
        // Pictures, sounds and scripts that the page asks for by itself are the site's own files.
        if (preg_match('/\.(?!html$)[a-z0-9]{2,12}$/i', $path) && ! str_starts_with($path, 'admin-api/')) {
            return redirect()->away('/'.implode('/', array_map(rawurlencode(...), explode('/', $path))));
        }

        return response()->view('manage.lesson-left', ['l' => $l, 'subject' => $subject, 'version' => $version, 'to' => route($route, ['version' => $version, 'path' => $dir.self::PAGE]).LessonDrafts::hash($l)], 404);
    }

    /** The page, or null if the site has none. $title: what is being looked at. */
    public static function html(object $lesson, string $title): ?string
    {
        $dir = self::dir($lesson->subject_key);
        $f = Seo::root().'/'.$dir.self::PAGE;
        $html = is_file($f) ? (string) file_get_contents($f) : '';
        if (! str_contains($html, '<head>')) {
            return null;
        }
        $live = LiveContent::path($lesson->subject_key);
        $html = (string) preg_replace_callback('/(<(?:script|link|img|source)\b[^>]*?\s(?:src|href)=")([^"#?]+)([^"]*")/i', function ($m) use ($dir, $live) {
            if (preg_match('~^(?:[a-z][a-z0-9+.-]*:|/)~i', $m[2])) {
                return $m[0];
            }
            $path = self::resolve($dir.$m[2]);

            return $path === $live ? $m[0] : $m[1].'/'.$path.$m[3];
        }, $html);
        $js = asset('ui/lesson-preview.js').'?v='.substr((string) hash_file('sha256', public_path('ui/lesson-preview.js')), 0, 10);
        $tag = '<meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><script src="'.e($js).'" data-grade="'.(int) substr($lesson->subject_key, 1).'" data-title="'.e($title).'"></script>';

        return preg_replace('/<head>/', '<head>'.strtr($tag, ['\\' => '\\\\', '$' => '\\$']), $html, 1);
    }

    /** a/b/../c => a/c. Never leaves the site's folder. */
    public static function resolve(string $path): string
    {
        $out = [];
        foreach (explode('/', $path) as $p) {
            if ($p === '..') {
                array_pop($out);
            } elseif ($p !== '.' && $p !== '') {
                $out[] = $p;
            }
        }

        return implode('/', $out);
    }
}
