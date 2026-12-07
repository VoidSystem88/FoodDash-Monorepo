<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Throwable;

class GoogleAuthController extends Controller
{
    public function redirect(Request $request)
    {
        if (!filled(config('services.google.client_id')) || !filled(config('services.google.client_secret'))) {
            return redirect()->route('login')->withErrors([
                'email' => 'Google Sign-In is not configured yet. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.',
            ]);
        }

        return $this->googleDriver($request)->redirect();
    }

    public function callback(Request $request)
    {
        if ($request->filled('error')) {
            return redirect()->route('login')->withErrors([
                'email' => 'Google Sign-In was cancelled.',
            ]);
        }

        try {
            $googleUser = $this->googleDriver($request)->user();
        } catch (Throwable $e) {
            return redirect()->route('login')->withErrors([
                'email' => 'Google authentication failed. Please try again.',
            ]);
        }

        $email = $googleUser->getEmail();
        $googleId = (string) $googleUser->getId();

        if (!$email || !$googleId) {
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

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->intended(route('dashboard'));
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
