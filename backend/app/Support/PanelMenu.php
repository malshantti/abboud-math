<?php

namespace App\Support;

use App\Models\KafalaPledge;
use App\Models\Subscription;

/**
 * The admin panel's menu: seven sections, each with its pages as tabs. Used by partials/admin-nav (the sections)
 * and partials/admin-tabs (the pages of the open section). A new page is added here and nowhere else.
 */
final class PanelMenu
{
    /** key => [label, icon, pages]; a page is [route, label, the route names it covers, what waits there]. */
    private const SECTIONS = [
        'overview' => ['نظرة عامة', 'home', [
            ['manage.dashboard', 'اليوم', ['manage.dashboard'], null],
            ['manage.live', 'المتصلون الآن', ['manage.live'], null],
            ['manage.answers', 'الإجابات', ['manage.answers'], null],
        ]],
        'content' => ['المحتوى', 'book', [
            ['manage.lessons', 'الدروس', ['manage.lessons'], null],
            ['manage.questions', 'بنك الأسئلة', ['manage.questions'], null],
            ['manage.media', 'الصور والأصوات', ['manage.media'], null],
        ]],
        'review' => ['المراجعة', 'check', [
            ['manage.reviews', 'المراجعة', ['manage.reviews', 'review'], 'notes'],
        ]],
        'problems' => ['البلاغات', 'megaphone', [
            ['manage.problems', 'بلاغات الناس', ['manage.problems'], 'reports'],
            ['manage.problems.errors', 'الأخطاء التلقائية', ['manage.problems.errors', 'manage.problems.error'], 'errors'],
        ]],
        'people' => ['الناس', 'users', [
            ['manage.students', 'الطلاب', ['manage.students', 'manage.student'], null],
            ['manage.users', 'الحسابات', ['manage.users', 'manage.user'], null],
            ['manage.schools', 'المدارس', ['manage.schools'], null],
            ['manage.activity', 'سجلّ النشاط', ['manage.activity'], null],
        ]],
        'money' => ['الاشتراكات', 'card', [
            ['manage.subscriptions', 'الاشتراكات', ['manage.subscriptions', 'manage.subscription'], 'requests'],
            ['manage.kafala', 'الكفالات', ['manage.kafala'], 'pledges'],
            ['manage.funnel', 'رحلة العائلات', ['manage.funnel'], null],
        ]],
        'settings' => ['الإعدادات', 'settings', [
            ['manage.settings', 'الأسعار والموقع', ['manage.settings'], null],
            ['manage.mail', 'البريد', ['manage.mail'], null],
            ['manage.seo', 'صفحات جوجل', ['manage.seo'], null],
        ]],
    ];

    private const WAITS = [
        'notes' => 'دروس طلب المدققون تعديلها', 'reports' => 'بلاغات جديدة', 'errors' => 'أخطاء جديدة',
        'requests' => 'طلبات بانتظار الدفع', 'pledges' => 'كفالات بانتظار تأكيد الدفع',
    ];

    /**
     * The menu for one request.
     *
     * @return list<array{key:string,label:string,icon:string,url:string,current:bool,waiting:int,title:string,tabs:list<array{label:string,url:string,current:bool,waiting:int,title:string}>}>
     */
    public static function for(?string $route): array
    {
        $waiting = self::waiting();
        [$openSection, $openPage] = self::find((string) $route);
        $out = [];
        foreach (self::SECTIONS as $key => [$label, $icon, $pages]) {
            $tabs = [];
            foreach ($pages as $i => [$name, $text, , $wait]) {
                $tabs[] = ['label' => $text, 'url' => route($name), 'current' => $key === $openSection && $i === $openPage,
                    'waiting' => $wait ? $waiting[$wait] : 0, 'title' => $wait ? self::WAITS[$wait] : ''];
            }
            $busy = array_filter($tabs, fn ($t) => $t['waiting'] > 0);
            $out[] = ['key' => $key, 'label' => $label, 'icon' => $icon, 'url' => $tabs[0]['url'], 'current' => $key === $openSection,
                'waiting' => array_sum(array_column($tabs, 'waiting')), 'title' => implode('، ', array_column($busy, 'title')), 'tabs' => $tabs];
        }

        return $out;
    }

    /** The section and page a route belongs to; the longest name wins, so «problems.errors» is not «problems». */
    public static function find(string $route): array
    {
        $best = [null, null];
        $length = 0;
        foreach (self::SECTIONS as $key => [, , $pages]) {
            foreach ($pages as $i => [, , $covers]) {
                foreach ($covers as $name) {
                    if (strlen($name) > $length && ($route === $name || str_starts_with($route, $name.'.'))) {
                        [$best, $length] = [[$key, $i], strlen($name)];
                    }
                }
            }
        }

        return $best;
    }

    /** What waits for the admin. A count that fails shows nothing; the menu never breaks a page. */
    private static function waiting(): array
    {
        $problems = Problems::counts();

        return [
            'notes' => Reviews::open(), 'reports' => $problems['reports'], 'errors' => $problems['errors'],
            // One WhatsApp request can hold several subjects: it is counted once.
            'requests' => rescue(fn () => Subscription::where('status', 'pending')->get(['id', 'batch'])->map(fn ($s) => $s->batch ?: 'id'.$s->id)->unique()->count(), 0, false),
            'pledges' => rescue(fn () => KafalaPledge::where('status', 'pending')->count(), 0, false),
        ];
    }
}
