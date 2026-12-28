<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/** Accounts for reviewers: made by the admin, opened with a link that works once and in which the reviewer chooses a password. */
class Invites
{
    public const DAYS = 7;

    public static function create(string $name, string $email): User
    {
        $u = new User(['name' => $name, 'email' => $email, 'password' => Str::random(40)]);
        $u->setRole('reviewer');
        $u->forceFill(['email_verified_at' => now()])->save();

        return $u;
    }

    /**
     * A new link, which ends the one before it, sent by email.
     *
     * @return array{url:string,sent:bool}
     */
    public static function send(User $reviewer): array
    {
        $url = URL::temporarySignedRoute('account.password.reset', now()->addDays(self::DAYS), ['token' => Password::broker('invites')->createToken($reviewer), 'email' => $reviewer->email, 'invite' => 1]);
        $subjects = implode("\n", Ar::forFamilies(fn () => array_map(Ar::subject(...), Reviews::subjects($reviewer))));
        $log = MailCenter::send('invite', $reviewer, $url, extra: ['subjects' => $subjects === '' ? 'المواد التي تسندها إليك إدارة الموقع' : $subjects]);

        return ['url' => $url, 'sent' => $log->status === 'sent'];
    }
}
