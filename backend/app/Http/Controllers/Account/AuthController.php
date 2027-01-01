<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Setting;
use App\Models\User;
use App\Support\Access;
use App\Support\Ar;
use App\Support\MailCenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Illuminate\View\View;

class AuthController extends Controller
{
    /** «من وين سمعت عنا؟» (optional, stored on users.heard_from). */
    public const HEARD_FROM = ['facebook' => 'فيسبوك', 'whatsapp' => 'واتساب', 'friend' => 'صديق أو قريب', 'school' => 'المدرسة', 'other' => 'غير ذلك'];

    public const MESSAGES = [
        'name.required' => 'أدخل الاسم.', 'name.max' => 'الاسم أطول من الحد المسموح.',
        'email.required' => 'أدخل البريد الإلكتروني.', 'email.email' => 'أدخل بريدًا إلكترونيًا صالحًا.',
        'email.max' => 'البريد الإلكتروني أطول من الحد المسموح.', 'email.unique' => 'هذا البريد مسجّل من قبل. سجّل الدخول أو استعد كلمة المرور.',
        'password.required' => 'أدخل كلمة المرور.', 'password.min' => 'كلمة المرور يجب أن تتكون من ٨ محارف على الأقل.',
        'password.confirmed' => 'كلمتا المرور غير متطابقتين.', 'password.max' => 'كلمة المرور أطول من الحد المسموح.',
        'token.required' => 'رابط إعادة التعيين غير صالح.',
    ];

    private function lower(Request $request): void
    {
        if (is_string($request->input('email'))) {
            $request->merge(['email' => Str::lower(trim($request->input('email')))]);
        }
    }

    private function passwordRules(): array
    {
        return ['required', 'string', 'confirmed', PasswordRule::min(8), 'max:72'];
    }

    /** Remember a same-site page (a lesson) to return to after login/register. Anything off-site is ignored. */
    public static function rememberReturn(Request $request): void
    {
        $url = $request->query('return');
        if (! is_string($url) || $url === '' || strlen($url) > 2000 || preg_match('#[\s\x5c]#', $url)) {
            return;
        }
        $origin = $request->getSchemeAndHttpHost();
        if (str_starts_with($url, '/') && ! str_starts_with($url, '//')) {
            $url = $origin.$url;
        }
        $p = parse_url($url);
        if (! $p || ! in_array($p['scheme'] ?? '', ['http', 'https'], true) || isset($p['user']) || isset($p['pass'])
            || strcasecmp($p['host'] ?? '', $request->getHost()) !== 0 || ($p['scheme'].'://'.$p['host'].(isset($p['port']) ? ':'.$p['port'] : '')) !== $origin) {
            return;
        }
        if (\App\Support\Landing::isAdminUrl($request, $url)) {
            return; // never send account users back to an admin page
        }
        $request->session()->put('url.intended', $url);
    }

    /** One free trial per email (normalized), even if the account is deleted and re-created. Call inside a transaction. */
    public static function claimTrial(User $user): void
    {
        $hash = Access::normalizedEmailHash($user->email);
        if (! DB::table('trial_claims')->where('email_hash', $hash)->exists()) {
            // During the free month new families get everything until its end; afterwards the normal trial.
            $user->trial_ends_at = Setting::freeMonthEnds() ?? now()->addDays(max(0, (int) Setting::get('trial_days')));
            DB::table('trial_claims')->insert(['email_hash' => $hash, 'created_at' => now()]);
        }
    }

    public function registerForm(Request $request): View
    {
        self::rememberReturn($request);
        $game = $request->query('plan') === 'game' && Setting::flag('village_free_enabled');

        return view('account.register', ['open' => Setting::flag('registration_open'), 'game' => $game]);
    }

    public function register(Request $request): RedirectResponse
    {
        abort_unless(Setting::flag('registration_open'), 403, 'التسجيل مغلق حاليًا.');
        // «قريتي» game-only sign-up: free, no trial, no payment; grades 3 and 4 for now (App\Support\Village).
        $game = $request->input('plan') === 'game';
        abort_if($game && ! Setting::flag('village_free_enabled'), 403, 'تسجيل قريتي المجاني مغلق حاليًا.');
        $this->botCheck($request);
        $this->lower($request);
        $request->merge(['phone' => User::normalizePhone($request->input('phone')) ?? (trim((string) $request->input('phone')) === '' ? null : 'bad')]);
        if (trim((string) $request->input('email')) === '') {
            $request->merge(['email' => null]);
        }
        $data = $request->validate(array_merge([
            'name' => ['required', 'string', 'max:80'],
            'phone' => ['nullable', 'required_without:email', 'regex:/^\d{9,15}$/', 'unique:users,phone'],
            'email' => ['nullable', 'required_without:phone', 'string', 'email', 'max:255', 'unique:users,email'],
            // Simple password (6+) for families; no confirmation field (show-password toggle instead).
            'password' => ['required', 'string', 'min:6', 'max:72'],
            'grade' => ['nullable', Rule::in(array_keys(Setting::gradeOptions()))],
            'child_name' => ['nullable', 'string', 'max:24'],
            'child_gender' => ['nullable', 'in:b,g'],
            'heard_from' => ['nullable', Rule::in(array_keys(self::HEARD_FROM))],
        ], $game ? ['grade' => ['required', Rule::in(array_map('strval', \App\Support\Village::GRADES))], 'village_consent' => ['accepted']] : []), self::MESSAGES + [
            'village_consent.accepted' => 'وافق على حفظ أجوبة طفلك باللعبة عشان نعمل تقرير التعلّم.',
            'phone.required_without' => 'أدخل رقم الجوال.', 'phone.regex' => 'أدخل رقم جوال صحيحًا، مثل ٠٥٩١٢٣٤٥٦٧.',
            'phone.unique' => 'هذا الرقم مسجّل من قبل. سجّل الدخول بالرقم وكلمة المرور.',
            'email.required_without' => 'أدخل رقم الجوال أو البريد الإلكتروني.',
            'password.min' => 'كلمة المرور يجب أن تتكون من ٦ محارف على الأقل.', 'grade.in' => 'اختر صف طفلك من القائمة.',
        ]);
        $email = $data['email'] ?? ('m'.$data['phone'].'@'.User::PHONE_EMAIL_DOMAIN);

        [$user, $student] = DB::transaction(function () use ($data, $email, $game) {
            $user = new User(['name' => trim($data['name']), 'email' => $email, 'password' => $data['password']]);
            $user->forceFill(['phone' => $data['phone'] ?? null, 'heard_from' => $data['heard_from'] ?? null]);
            $user->setRole('parent');
            if ($game) {
                $user->game_only = true; // no trial now: the family starts it later from the village report, once per email
            } else {
                self::claimTrial($user);
            }
            $user->last_login_at = now();
            $user->save();
            $student = null;
            if ($game) {
                ActivityLog::record('village_signup', $user->email, null, $user);
            }
            if (! empty($data['grade'])) {
                $student = $user->students()->make(['name' => trim((string) ($data['child_name'] ?? '')) ?: 'طفلي', 'grade' => (int) $data['grade'], 'gender' => $data['child_gender'] ?? null]);
                $student->save();
            }

            return [$user, $student];
        });

        Auth::login($user, true);
        $request->session()->regenerate();
        \App\Support\Devices::claim($request, $user);
        ActivityLog::record('register', $user->email, null, $user);
        self::funnelSignup($user, isset($data['email']) ? 'email' : 'phone');
        $freed = 0;
        if ($student) {
            \App\Support\Funnel::log('child_created', ['student_id' => $student->id, 'meta' => ['grade' => $student->grade, 'signup' => 'one_step']]);
            if (! $game && ($ends = Setting::freeMonthEnds())) {
                $freed = app(HomeController::class)->activateFree($user, $student, $ends);
            }
        }
        // Welcome email only for a real address (mobile-only families get no email). The account works fully without verification.
        if (! User::isPlaceholderEmail($user->email)) {
            MailCenter::send('welcome', $user, MailCenter::welcomeLink());
            if (MailCenter::enabled('verify')) {
                MailCenter::send('verify', $user, MailCenter::verifyUrl($user));
            } else {
                $user->forceFill(['email_verified_at' => now()])->save();
            }
        } else {
            $user->forceFill(['email_verified_at' => now()])->save();
        }
        if ($student && $game) {
            \App\Support\Landing::scrubIntended($request);

            return redirect()->to(MailCenter::siteUrl().'login.html?sync=1&next=qaryati/')->with('status', 'أهلًا بك! قرية '.$student->name.' جاهزة.');
        }
        if ($student) {
            \App\Support\Landing::scrubIntended($request);

            return redirect()->to(MailCenter::siteUrl().'login.html?sync=1')->with('status', 'أهلًا بك! أُنشئ حسابك'.($freed ? ' وفُعّلت جميع مواد '.Ar::grade($student->grade).' مجانًا' : '').'.');
        }
        \App\Support\Landing::scrubIntended($request);

        return redirect()->intended(route('account.home', absolute: false))->with('status', 'أهلًا بك! أُنشئ حسابك. أضف الآن طلابك.');
    }

    /** Minimum seconds between showing the signup form and submitting it (bots post instantly). */
    public const MIN_FILL_SECONDS = 3;

    /** Hidden honeypot field + signed form timestamp, both checked server-side. Google sign-in is not affected. */
    private function botCheck(Request $request): void
    {
        if (app()->runningUnitTests() && ! config('app.bot_check')) {
            return; // feature tests post the form directly; BotCheckTest turns this on
        }
        $reason = null;
        if (trim((string) $request->input('website', '')) !== '') {
            $reason = 'honeypot';
        } else {
            try {
                $at = (int) \Illuminate\Support\Facades\Crypt::decryptString((string) $request->input('form_t'));
            } catch (\Throwable) {
                $at = 0;
            }
            if ($at <= 0) {
                $reason = 'no_token';
            } elseif (time() - $at < self::MIN_FILL_SECONDS) {
                $reason = 'too_fast';
            }
        }
        if ($reason !== null) {
            \Illuminate\Support\Facades\Log::warning('register.blocked '.$reason, ['ip' => $request->ip(), 'ua' => mb_substr((string) $request->userAgent(), 0, 200)]);
            throw ValidationException::withMessages(['form' => 'لم يكتمل التسجيل. انتظر لحظة ثم اضغط «إنشاء الحساب» مرة أخرى.']);
        }
    }

    public function loginForm(Request $request): View
    {
        self::rememberReturn($request);
        return view('account.login');
    }

    public function login(Request $request): RedirectResponse
    {
        $this->lower($request);
        // The login field takes an email or a mobile number (families who signed up with a mobile only).
        $raw = (string) $request->input('email');
        $phone = ! str_contains($raw, '@') ? User::normalizePhone($raw) : null;
        $data = $request->validate(['email' => array_merge(['required', 'string', 'max:255'], $phone ? [] : ['email']), 'password' => ['required', 'string', 'max:1024']], self::MESSAGES + ['email.required' => 'أدخل رقم الجوال أو البريد الإلكتروني.', 'email.email' => 'أدخل رقم جوال صحيحًا أو بريدًا إلكترونيًا صالحًا.']);
        if ($phone) {
            $data['email'] = (string) (User::where('phone', $phone)->value('email') ?? ('m'.$phone.'@'.User::PHONE_EMAIL_DOMAIN));
        }
        $key = 'account-login:'.hash('sha256', $data['email'].'|'.$request->ip());
        $ipKey = 'account-login-ip:'.hash('sha256', (string) $request->ip());
        if (RateLimiter::tooManyAttempts($key, 5) || RateLimiter::tooManyAttempts($ipKey, 30)) {
            $s = max(RateLimiter::availableIn($key), RateLimiter::availableIn($ipKey));
            throw ValidationException::withMessages(['email' => 'محاولات الدخول كثيرة. حاول مجددًا بعد '.\App\Support\Ar::num($s).' ثانية.']);
        }
        if (! Auth::attempt(['email' => $data['email'], 'password' => $data['password']], true)) {
            RateLimiter::hit($key, 60);
            RateLimiter::hit($ipKey, 60);
            throw ValidationException::withMessages(['email' => 'البريد الإلكتروني أو كلمة المرور غير صحيحة.']);
        }
        $user = Auth::user();
        if ($user->isDisabled()) {
            Auth::logout();
            throw ValidationException::withMessages(['email' => 'هذا الحساب معطّل. تواصل مع إدارة الموقع.']);
        }
        RateLimiter::clear($key);
        $request->session()->regenerate();
        $user->forceFill(['last_login_at' => now()])->save();
        \App\Support\Devices::claim($request, $user);
        ActivityLog::record('login', $user->email);
        if (! $user->isTeam()) {
            \App\Support\Funnel::link($user);
            \App\Support\Funnel::log('login', ['user_id' => $user->id, 'meta' => ['method' => 'email']]);
        }
        \App\Support\Landing::scrubIntended($request);

        return redirect()->intended(\App\Support\Landing::home($user));
    }

    /** Journey log for a new family account: link the anonymous visitor, then registered + trial started. Never blocks. */
    public static function funnelSignup(User $user, string $method): void
    {
        \App\Support\Funnel::link($user);
        \App\Support\Funnel::log('registered', ['user_id' => $user->id, 'meta' => ['method' => $method]]);
        if ($user->trial_ends_at) {
            \App\Support\Funnel::log('trial_started', ['user_id' => $user->id, 'meta' => ['until' => $user->trial_ends_at->toDateString()]]);
        }
    }

    public function logout(Request $request): RedirectResponse
    {
        ActivityLog::record('logout');
        if (($u = $request->user()) && ! $u->isTeam()) {
            \App\Support\Funnel::log('logout', ['user_id' => $u->id]);
        }
        Auth::logout();
        \App\Support\Devices::forget();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('account.login')->with('status', 'تم تسجيل الخروج. تقدّم الطلاب محفوظ.');
    }

    public function forgotForm(): View
    {
        // Accounts made with a mobile number only have no mailbox: they ask the administration on WhatsApp.
        $text = 'مرحبًا، نسيت كلمة المرور لحسابي في '.Setting::get('site_name').'. رقم الجوال المسجّل في الحساب: ';

        return view('account.forgot', ['whatsapp' => 'https://wa.me/'.MailCenter::whatsapp().'?text='.rawurlencode($text)]);
    }

    public function sendResetLink(Request $request): RedirectResponse
    {
        $this->lower($request);
        $raw = (string) $request->input('email');
        if (! str_contains($raw, '@') && User::normalizePhone($raw)) { // said to everyone, whether or not the number is registered
            throw ValidationException::withMessages(['email' => 'الرابط يُرسل إلى البريد الإلكتروني فقط. إن سجّلت برقم الجوال فاستعد كلمة المرور عبر واتساب من الزر في الأسفل.']);
        }
        $data = $request->validate(['email' => ['required', 'string', 'email', 'max:255']], self::MESSAGES);
        $user = User::where('email', $data['email'])->first();
        if ($user && ! $user->isDisabled() && ! User::isPlaceholderEmail($user->email)) {
            Password::sendResetLink(['email' => $data['email']]);
        }

        // Same answer whether or not the address exists (no account enumeration).
        return back()->with('status', 'إن كان البريد مسجّلًا لدينا فستصلك رسالة فيها رابط لتعيين كلمة مرور جديدة خلال دقائق.');
    }

    public function resetForm(Request $request, string $token): View
    {
        // Links in our emails are signed and expire with the token (60 minutes).
        $expired = $request->has('signature') && ! $request->hasValidSignature();
        // An invitation to a reviewer is the same page with a token of its own kind (Invites.php).
        $invite = $request->boolean('invite');

        return view('account.reset', ['token' => $token, 'email' => (string) $request->query('email', ''), 'expired' => $expired, 'invite' => $invite]);
    }

    /** Activation link from the email. Works without being logged in (another device is fine). */
    public function verify(Request $request, int $id, string $hash): RedirectResponse
    {
        $user = User::find($id);
        $to = Auth::check() ? route('account.home') : route('account.login');
        if (! $request->hasValidSignature() || ! $user || ! hash_equals(sha1($user->email), $hash)) {
            return redirect($to)->withErrors(['email' => 'رابط التفعيل غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا من صفحة حسابك.']);
        }
        if (! $user->isVerified()) {
            $user->forceFill(['email_verified_at' => now()])->save();
            ActivityLog::record('email.verify', $user->email, null, $user);
            \App\Support\Funnel::log('email_verified', ['user_id' => $user->id]);
            // Accounts created before the welcome moved to signup still get it once.
            if (! MailCenter::alreadySent($user, 'welcome')) {
                MailCenter::send('welcome', $user, MailCenter::welcomeLink());
            }
        }

        return redirect($to)->with('status', 'تم تفعيل حسابك وتأكيد بريدك الإلكتروني. شكرًا لك.');
    }

    public function resendVerification(Request $request): RedirectResponse
    {
        $user = $request->user();
        if ($user->isVerified()) {
            return back()->with('status', 'حسابك مفعّل من قبل.');
        }
        $log = MailCenter::send('verify', $user, MailCenter::verifyUrl($user));

        return back()->with('status', $log->status === 'sent' ? 'أرسلنا رابط تفعيل جديدًا إلى بريدك. تفقّد صندوق الوارد والرسائل غير المرغوب فيها.' : 'تعذّر إرسال الرسالة الآن. حاول لاحقًا.');
    }

    public function reset(Request $request): RedirectResponse
    {
        $this->lower($request);
        $request->validate(['token' => ['required'], 'email' => ['required', 'email'], 'password' => $this->passwordRules()], self::MESSAGES);
        $invite = $request->boolean('invite');
        $status = Password::broker($invite ? 'invites' : null)->reset($request->only('email', 'password', 'password_confirmation', 'token'), function (User $user, string $password) {
            $user->forceFill(['password' => Hash::make($password), 'remember_token' => Str::random(60)])->save();
            ActivityLog::record('password.reset', $user->email, null, $user);
        });
        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => $invite ? 'رابط الدعوة غير صالح أو استُعمل من قبل. اطلب رابطًا جديدًا من إدارة الموقع.' : 'رابط إعادة التعيين غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.']);
        }

        return redirect()->route('account.login')->with('status', 'تم تعيين كلمة المرور الجديدة. سجّل الدخول الآن.');
    }
}
