<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The family account pages. A school student's name, grade and class are set by the school, so they go to their school page. */
class FamilyAccount
{
    public function handle(Request $request, Closure $next): Response
    {
        $u = $request->user();
        if (! $u || ! $u->isSchoolStudent()) {
            return $next($request);
        }
        abort_if($request->expectsJson() || ! $request->isMethodSafe(), 403, 'بياناتك في المدرسة يعدّلها معلّمك أو إدارة مدرستك.');

        return $u->school ? redirect()->route('school.me', $u->school) : redirect()->away(\App\Support\Landing::home($u));
    }
}
