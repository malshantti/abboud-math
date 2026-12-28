<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use RuntimeException;

/**
 * The pictures and recordings of a lesson, for the editor.
 *
 * Pictures are part of the lesson as the site writes them. In the form a picture is always its place on the site
 * («g4/science/bookimg/liver.webp», «media/u/…»), and full()/stored() turn that into what the lesson's own page expects.
 *
 * Recordings are not in the lesson: each subject has its own index of them (LessonSound). A version keeps only what the admin
 * chose: the place of the text in the lesson => the file, or '' for a text that should have none.
 */
class LessonMedia
{
    /** Uploads from the editor are for children's phones: the page makes pictures smaller before it sends them. */
    private const MAX = ['image' => 3 * 1024 * 1024, 'audio' => 8 * 1024 * 1024];

    private const NAMES = ['image' => ['png', 'jpg', 'webp', 'gif'], 'audio' => ['mp3', 'm4a']];

    /** The folder of a subject's page: g4-science => g4/science/ */
    public static function dir(string $subject): string
    {
        return str_replace('-', '/', $subject).'/';
    }

    /** What the lesson has => its place on the site. $book: the lesson has only a name inside bookimg/. */
    public static function full(?string $stored, string $dir, bool $book): string
    {
        return (string) $stored === '' ? '' : LessonPreview::resolve($dir.($book ? 'bookimg/' : '').$stored);
    }

    public static function stored(string $full, string $dir, bool $book): string
    {
        $own = $dir.($book ? 'bookimg/' : '');
        if (str_starts_with($full, $own)) {
            return substr($full, strlen($own));
        }

        return ($book ? '../../../' : '../../').$full;
    }

    /** A file of this kind that is on the site now. */
    public static function exists(string $path, string $kind): bool
    {
        return MediaLibrary::type($path) === $kind && MediaLibrary::safe($path) === $path;
    }

    /** @return array{0:int,1:int,2:int} width, height, bytes */
    public static function size(string $path): array
    {
        $f = MediaLibrary::root().'/'.$path;
        $s = @getimagesize($f) ?: [0, 0];

        return [(int) $s[0], (int) $s[1], (int) @filesize($f)];
    }

    /**
     * Keeps a picture or a recording sent from the editor, under a name of its own.
     *
     * @return array{path:string,w:int,h:int}
     */
    public static function take(UploadedFile $file, string $kind): array
    {
        $ext = MediaLibrary::kindOf($file->getRealPath());
        if (! in_array($ext, self::NAMES[$kind], true)) {
            throw new RuntimeException($kind === 'image' ? 'هذا الملف ليس صورة. اختر صورة PNG أو JPG أو WebP أو GIF.' : 'هذا الملف ليس تسجيلًا يعمل على كل الأجهزة. اختر ملف MP3 أو M4A.');
        }
        if ($file->getSize() > self::MAX[$kind]) {
            throw new RuntimeException($kind === 'image' ? 'الصورة كبيرة: الحد 3 ميغابايت.' : 'التسجيل كبير: الحد 8 ميغابايت.');
        }
        if ($kind === 'image' && min(array_slice(getimagesize($file->getRealPath()) ?: [0, 0], 0, 2)) < 24) {
            throw new RuntimeException('الصورة صغيرة جدًا، فلن تظهر واضحة.');
        }
        $path = MediaLibrary::store($file);
        if (! self::exists($path, $kind)) {
            throw new RuntimeException('لم يُحفظ الملف على الموقع. جرّب مرة أخرى.');
        }
        [$w, $h] = $kind === 'image' ? self::size($path) : [0, 0];

        return ['path' => $path, 'w' => $w, 'h' => $h];
    }
}
