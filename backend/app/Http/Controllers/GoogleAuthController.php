<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Throwable;

class GoogleAuthController extends Controller
{
    public function redirect(Request $request)
    {
        if (!filled(config('services.google.client_id')) || !filled(config('services.google.client_secret'))) {
            if ($request->boolean('app_redirect')) {
                return $this->appBridgeResponse(null, 'Google Sign-In is not configured yet.');
            }
            return redirect()->route('login')->withErrors([
                'email' => 'Google Sign-In is not configured yet. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.',
            ]);
        }

        if ($request->boolean('app_redirect')) {
            session(['google_app_redirect' => true]);
        }

        return $this->googleDriver($request)->redirect();
    }

    public function callback(Request $request)
    {
        $isAppRedirect = (bool) session()->pull('google_app_redirect', false);

        if ($request->filled('error')) {
            if ($isAppRedirect) {
                return $this->appBridgeResponse(null, 'Google Sign-In was cancelled.');
            }
            return redirect()->route('login')->withErrors([
                'email' => 'Google Sign-In was cancelled.',
            ]);
        }

        try {
            $googleUser = $this->googleDriver($request)->user();
        } catch (Throwable $e) {
            if ($isAppRedirect) {
                return $this->appBridgeResponse(null, 'Google authentication failed. Please try again.');
            }
            return redirect()->route('login')->withErrors([
                'email' => 'Google authentication failed. Please try again.',
            ]);
        }

        $email = $googleUser->getEmail();
        $googleId = (string) $googleUser->getId();

        if (!$email || !$googleId) {
            if ($isAppRedirect) {
                return $this->appBridgeResponse(null, 'Unable to read email address from your Google account.');
            }
            return redirect()->route('login')->withErrors([
                'email' => 'Unable to read email address from your Google account.',
            ]);
        }

        $user = User::where('google_id', $googleId)
            ->orWhere('email', $email)
            ->first();

        if ($user) {
            $updates = [];
            if (!$user->google_id) {
                $updates['google_id'] = $googleId;
            }
            if ($googleUser->getAvatar() && $user->google_avatar !== $googleUser->getAvatar()) {
                $updates['google_avatar'] = $googleUser->getAvatar();
            }
            if (!$user->hasVerifiedEmail()) {
                $updates['email_verified_at'] = now();
            }
            if (!empty($updates)) {
                $user->update($updates);
            }

            if ($user->status !== 'approved') {
                if ($isAppRedirect) {
                    return $this->appBridgeResponse(null, 'Your account is ' . $user->status . '. Please wait for admin approval.');
                }
                return redirect()->route('login')->withErrors([
                    'email' => 'Your account is ' . $user->status . '. Please wait for admin approval.',
                ]);
            }
        } else {
            $user = User::create([
                'name' => $googleUser->getName() ?: Str::before($email, '@'),
                'email' => $email,
                'google_id' => $googleId,
                'google_avatar' => $googleUser->getAvatar(),
                'email_verified_at' => now(),
                'password' => Hash::make(Str::random(32)),
                'role' => 'customer',
                'status' => 'approved',
            ]);
        }

        if ($isAppRedirect) {
            $token = Str::random(64);
            Cache::put('app_google_login:' . $token, $user->id, now()->addMinutes(3));
            return $this->appBridgeResponse($token);
        }

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->intended(route('dashboard'));
    }

    public function appLogin(Request $request)
    {
        $token = (string) $request->query('token', '');
        $error = (string) $request->query('error', '');

        if ($error !== '') {
            return redirect()->route('login')->withErrors([
                'email' => $error,
            ]);
        }

        if ($token === '') {
            return redirect()->route('login')->withErrors([
                'email' => 'Missing app login token. Please try again.',
            ]);
        }

        $userId = Cache::pull('app_google_login:' . $token);
        $user = $userId ? User::find($userId) : null;

        if (!$user || $user->status !== 'approved') {
            return redirect()->route('login')->withErrors([
                'email' => 'Google sign-in session expired or account is not approved.',
            ]);
        }

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->route('dashboard');
    }

    private function appBridgeResponse(?string $token, ?string $error = null)
    {
        $deepLink = $token
            ? 'dashbite://auth?token=' . urlencode($token)
            : 'dashbite://auth?error=' . urlencode($error ?? 'Google Sign-In failed.');

        $safeDeepLink = htmlspecialchars($deepLink, ENT_QUOTES, 'UTF-8');
        $jsDeepLink = json_encode($deepLink);
        $title = $token ? 'Returning to DashBite...' : 'Google Sign-In Notice';
        $message = $token
            ? 'Signed in! Returning you to the DashBite app...'
            : htmlspecialchars($error ?? 'Unable to complete sign-in.', ENT_QUOTES, 'UTF-8');

        $html = <<<HTML
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{$title}</title>
    <style>
        body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; text-align: center; }
        .card { background: #fff; border-radius: 20px; padding: 28px 24px; max-width: 360px; width: 100%; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.1); }
        h2 { margin: 0 0 8px; font-size: 20px; }
        p { margin: 0 0 20px; color: #475569; font-size: 14px; line-height: 1.5; }
        a.btn { display: inline-block; background: #ea580c; color: #fff; text-decoration: none; font-weight: 700; padding: 12px 20px; border-radius: 12px; font-size: 14px; }
    </style>
</head>
<body>
    <div class="card">
        <h2>DashBite</h2>
        <p>{$message}</p>
        <a class="btn" href="{$safeDeepLink}">Open DashBite App</a>
    </div>
    <script>
        window.location.replace({$jsDeepLink});
    </script>
</body>
</html>
HTML;

        return response($html, 200)->header('Content-Type', 'text/html; charset=UTF-8');
    }

    private function googleDriver(Request $request)
    {
        $driver = Socialite::driver('google');
        $configured = config('services.google.redirect');

        if (is_string($configured) && str_starts_with($configured, '/')) {
            $driver->redirectUrl($request->getSchemeAndHttpHost() . $request->getBaseUrl() . $configured);
        }

        return $driver;
    }
}
