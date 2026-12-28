<?php

namespace App\Support;

/**
 * A lesson to be read by its reviewer: the same fields the editor shows (LessonForm::model), without anything to change. Every
 * item of a list is a part of its own that a note can be tied to; «at» is its place in the lesson (qs.2: the third question).
 */
class LessonReading
{
    /**
     * @param  array  $sections  LessonForm::model()
     * @return list<array{title:string,parts:list<array{at:string,name:string,cells:list<array>}>}>
     */
    public static function of(array $sections, string $dir): array
    {
        $out = [];
        $single = null;
        foreach ($sections as ['path' => $path, 'field' => $f, 'value' => $v]) {
            if ($f['type'] !== 'list') {
                // Title, goal, page… are read together, each still with a place of its own.
                $cells = self::cells($f, $v, $dir, $f['type'] !== 'row');
                if ($cells) {
                    $single ??= array_push($out, ['title' => 'عن الدرس', 'parts' => []]) - 1;
                    $out[$single]['parts'][] = ['at' => $path, 'name' => $f['label'] ?? $cells[0]['label'] ?? 'الدرس', 'cells' => $cells];
                }

                continue;
            }
            $parts = [];
            foreach ($v as $n => $item) {
                if ($cells = self::cells($f['of'], $item['v'], $dir)) {
                    $parts[] = ['at' => $path.'.'.$n, 'name' => $f['one'].' '.Ar::num($n + 1), 'cells' => $cells];
                }
            }
            if ($parts) {
                $out[] = ['title' => $f['label'], 'parts' => $parts];
            }
        }

        return $out;
    }

    /** Place => its name in words. */
    public static function places(array $sections): array
    {
        $out = [];
        foreach ($sections as $s) {
            foreach ($s['parts'] as $p) {
                $out[$p['at']] = $s['title'].' › '.$p['name'];
            }
        }

        return $out;
    }

    /** @return list<array{t:string,label:string}> what is to be read in one value; empty fields are left out */
    private static function cells(array $f, mixed $v, string $dir, bool $named = false): array
    {
        $label = $f['label'] ?? '';
        $one = fn (string $t, array $more) => [['t' => $t, 'label' => $label] + $more];
        switch ($f['type']) {
            case 'row':
                $out = [];
                foreach ($f['fields'] as [$k, $sub]) {
                    if (property_exists($v, (string) $k)) {
                        array_push($out, ...self::cells($sub, $v->{$k}, $dir, true));
                    }
                }

                return $out;
            case 'list':
                $items = array_values(array_filter(array_map(fn ($x) => self::cells($f['of'], $x['v'], $dir), $v)));

                return $items ? $one('list', ['items' => $items]) : [];
            case 'choice':
                return $one('choice', ['options' => array_map(fn ($x) => ['text' => (string) $x['v'], 'scene' => $x['scene'] ?? null], $v['o']), 'answer' => $v['a']]);
            case 'image':
                return $v === '' ? [] : $one('image', ['src' => '/'.$v, 'alt' => '']);
            case 'leaf':
                $src = $v['f'] !== '' ? $v['f'] : ($v['p'] ? $f['dir'].'bookimg/p'.$v['p'].'.webp' : '');

                return $src === '' ? [] : $one('image', ['src' => '/'.$src, 'alt' => $v['p'] ? 'صفحة الكتاب '.Ar::num($v['p']) : '']);
            case 'scene':
                return $v['f'] !== '' ? $one('image', ['src' => '/'.$v['f'], 'alt' => $v['alt']]) : ($v['d'] ? $one('note', ['text' => $v['d'].' (تراه في «جرّب كطالب»)']) : []);
            case 'heard':
                return $one('note', ['text' => 'يسمع الطفل: «'.$v.'»']);
            case 'page':
                return $v ? $one('text', ['text' => 'ص '.($v >= 1000 ? Ar::num($v - 1000).' (الجزء الثاني)' : Ar::num($v)), 'ltr' => false]) : [];
            case 'flag':
                return $one('flag', ['text' => $v ? $f['yes'] : $f['no'], 'yes' => (bool) $v]);
            case 'html':
                return trim((string) $v) === '' ? [] : $one('html', ['html' => self::pictures((string) $v, $f['dir'] ?? $dir)]);
        }
        $v = trim((string) $v);

        return $v === '' ? [] : [['t' => 'text', 'label' => $named ? $label : '', 'text' => $v, 'ltr' => $f['ltr'] ?? false]];
    }

    /** Pictures in a rich text are named from the subject's folder; this page is somewhere else. */
    private static function pictures(string $html, string $dir): string
    {
        return (string) preg_replace_callback('/(<img\b[^>]*\ssrc=")(?!\/|[a-z]+:)([^"]*)/i', fn ($m) => $m[1].'/'.LessonPreview::resolve($dir.$m[2]), $html);
    }
}
