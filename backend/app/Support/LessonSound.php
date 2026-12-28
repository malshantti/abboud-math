<?php

namespace App\Support;

/**
 * Which recording a text of a lesson has. The site finds recordings in five ways, by subject:
 *   g1    a sum of the words (g1/shared/audio.js)
 *   g3    the step has the name of its recording («say»)
 *   ar    Arabic of grades 4 to 8: the number of the line in the lesson
 *   en    English of grades 2 to 8: the words themselves
 *   math  grades 6 and 8: the part of the explanation (idea, r0, ex2, …)
 * live-merge.js puts the admin's recordings into the same index, so the pages play them as they play their own.
 */
class LessonSound
{
    /** Files of the subject's page that together are its index of recordings. */
    private const FILES = ['audio.js', 'audio-index.js', 'audio-manifest.js', 'audio-en.js', 'audio-extra.js', 'audio-ar.js', 'narration.js', 'content.js'];

    public static function family(string $subject): ?string
    {
        [$g, $s] = [(int) substr($subject, 1), substr($subject, 3)];

        return match (true) {
            $subject === 'g3-english' => null, // its recordings are written into its steps
            $s === 'english' && $g > 1 => 'en',
            $g === 1 => 'g1',
            $g === 3 => 'g3',
            $s === 'arabic' && $g > 3 => 'ar',
            $s === 'math' && ($g === 6 || $g === 8) => 'math',
            default => null,
        };
    }

    /**
     * For the editor: how to find the recording that each text has now, and what the admin chose for it.
     *
     * @return array<string,array{k:mixed,f?:string}> place in the form => key in the subject's index, and the chosen file
     */
    public static function of(string $subject, object $lesson, object $site, string $shape): array
    {
        $out = [];
        $find = self::finder($subject, $site, $shape);
        foreach (LessonForm::voices($lesson, $shape) as $p) {
            $out[$p['at']] = ['k' => $find($p)] + (isset($lesson->sounds[$p['path']]) ? ['f' => $lesson->sounds[$p['path']]] : []);
        }

        return $out;
    }

    /** What live-merge.js needs for each text whose recording the admin chose: [file, where, more]. */
    public static function site(string $subject, object $lesson, string $shape): array
    {
        $out = [];
        $family = self::family($subject);
        $lines = [];
        foreach (LessonForm::voices($lesson, $shape) as $p) {
            $n = $lines[$p['list']] = ($lines[$p['list']] ?? -1) + 1;
            if (! isset($lesson->sounds[$p['path']])) {
                continue;
            }
            $out[] = [$lesson->sounds[$p['path']], ...match ($family) {
                'en' => $p['lang'] === 'ar' ? [$p['text'], 'ar'] : [$p['text']],
                'ar' => [$n],
                'math' => [self::part($p['path'])],
                default => [$p['path']],
            }];
        }

        return $out;
    }

    /** The scripts of the subject's page that hold its recordings, in the page's order. */
    public static function scripts(string $subject): array
    {
        $family = self::family($subject);
        $dir = LessonMedia::dir($subject);
        $f = Seo::root().'/'.$dir.LessonPreview::PAGE;
        if ($family === null || ! is_file($f)) {
            return [];
        }
        preg_match_all('/<script\b[^>]*?\ssrc="([^"#?]+)([^"]*)"/i', (string) file_get_contents($f), $m, PREG_SET_ORDER);
        $out = [];
        foreach ($m as [, $src, $v]) {
            if (in_array(basename($src), self::FILES, true) && (basename($src) !== 'content.js' || $family === 'g3') && ! preg_match('~^([a-z]+:|/)~i', $src)) {
                $out[] = '/'.LessonPreview::resolve($dir.$src).$v;
            }
        }

        return $out;
    }

    /** The recording follows its text, as live-merge.js does: found by the words, wherever the text was moved to. */
    private static function finder(string $subject, object $site, string $shape): callable
    {
        $family = self::family($subject);
        [$id] = explode(':', substr($site->key, strlen($subject) + 1).':');
        if ($family === 'g1') {
            return fn (array $p) => (object) array_filter(['say' => $p['owner']->{$p['say']} ?? null, 'lang' => $p['say'] === 'sayExplain' ? 'ar' : null]);
        }
        if ($family === 'en') {
            return fn (array $p) => $p['lang'] === 'ar' ? 'ar' : 'en';
        }
        $same = $near = $n = [];
        foreach (LessonForm::voices($site, $shape) as $p) {
            $i = $n[$p['list']] = ($n[$p['list']] ?? -1) + 1;
            $key = match ($family) {
                'g3' => is_string($p['owner']->say ?? null) ? $p['owner']->say : null,
                'ar' => str_replace('-arabic', 'ar', $subject).'-'.$id.'-'.(['paras' => 'read', 'verses' => 'poem', 'lines' => 'poem'][last(explode('.', $p['list']))] ?? 'gr').'-'.$i,
                default => $id.'/'.self::part($p['path']),
            };
            if ($key !== null) {
                $same[$p['text']] = $key;
                $near[LessonForm::words($p['text'])] = $key;
            }
        }

        return function (array $p) use ($family, $same, $near) {
            $key = $same[$p['text']] ?? ($family === 'math' ? null : $near[LessonForm::words($p['text'])] ?? null);

            // Grade 3: the step says which recording it wants, and keeps it only with its own words.
            return $family === 'g3' && ($p['owner']->say ?? null) !== $key ? null : $key;
        };
    }

    /** content.r.2 => r2 */
    private static function part(string $path): string
    {
        $k = explode('.', $path);

        return ['t' => 'idea', 'act' => 'act'][$k[1]] ?? $k[1].$k[2];
    }
}
