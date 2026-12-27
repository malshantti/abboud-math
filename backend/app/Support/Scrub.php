<?php

namespace App\Support;

use App\Models\User;

/** Removes personal data from free text before it is stored with a report or an error. */
class Scrub
{
    /** Emails, phone numbers, tokens and link queries. $names: words to hide too (the names on the sender's account). */
    public static function text(mixed $s, int $max, array $names = []): ?string
    {
        if (! is_scalar($s)) {
            return null;
        }
        $s = mb_scrub((string) $s, 'UTF-8');
        $s = mb_substr($s, 0, $max * 4); // enough to clean, never megabytes
        $s = preg_replace('/[^\P{C}\n]/u', ' ', $s) ?? '';
        $s = preg_replace('/[^\s@<>"\']+@[^\s@<>"\']+\.[^\s@<>"\']+/u', '[بريد]', $s) ?? '';
        $s = preg_replace('~(https?://[^\s?#"\']+)[?#][^\s"\')]*~u', '$1', $s) ?? '';
        $s = preg_replace('/\b(bearer\s+|(?:token|password|secret|key|code|pin)\s*[=:]\s*)[^\s,;&"\']{4,}/iu', '$1[رمز]', $s) ?? '';
        $s = preg_replace('/\b(?=[A-Za-z0-9_\-]*\d)(?=[A-Za-z0-9_\-]*[A-Za-z])[A-Za-z0-9_\-]{24,}\b/', '[رمز]', $s) ?? '';
        $s = preg_replace('/(?<![\p{Nd}.])\+?\p{Nd}(?:[ \-]?\p{Nd}){7,14}(?![\p{Nd}])/u', '[رقم]', $s) ?? '';
        foreach ($names as $n) {
            $s = preg_replace('/(?<!\p{L})'.preg_quote($n, '/').'(?!\p{L})/iu', '[اسم]', $s) ?? $s;
        }
        $s = trim($s);

        return $s === '' ? null : mb_substr($s, 0, $max);
    }

    /** Every name on the account (its own and its children's), word by word. */
    public static function names(?User $user): array
    {
        if (! $user) {
            return [];
        }
        $words = preg_split('/\s+/u', implode(' ', [$user->name, ...$user->students()->pluck('name')->all()])) ?: [];

        return array_values(array_unique(array_filter($words, fn ($w) => mb_strlen($w) >= 3)));
    }

    /** A path on this site, with only the query keys that say which lesson is open. */
    public static function page(mixed $url): ?string
    {
        if (! is_string($url) || strlen($url) > 1000) {
            return null;
        }
        $p = (string) parse_url($url, PHP_URL_PATH);
        if (! preg_match('~^/(?!/)[A-Za-z0-9/_.\-]*$~', $p) || str_contains($p, '..')) {
            return null;
        }
        parse_str((string) parse_url($url, PHP_URL_QUERY), $q);
        $q = array_filter(array_intersect_key($q, array_flip(['l', 'u', 's', 'engine'])), fn ($v) => is_string($v) && preg_match('/^[A-Za-z0-9_.:\-]{1,40}$/', $v));
        $out = $p.($q ? '?'.http_build_query($q) : '');

        return strlen($out) <= 200 ? $out : null;
    }

    public static function subject(mixed $s): ?string
    {
        return is_string($s) && preg_match('/^g\d{1,2}-[a-z]{2,12}$/', $s) ? $s : null;
    }

    /** Lesson and question ids, version numbers: a short code, or nothing. */
    public static function code(mixed $s, int $max = 80): ?string
    {
        return is_scalar($s) && preg_match('/^[\p{L}\p{N}_.:|\/#\-]{1,'.$max.'}$/u', (string) $s) ? (string) $s : null;
    }
}
