<?php

namespace App\Http\Middleware;

use App\Models\SystemConfig;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     */
    protected $rootView = 'inertia';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'appName' => config('app.name', 'FoodDash'),
            'auth' => [
                'user' => function () use ($request) {
                    $user = $request->user();
                    if (!$user) {
                        return null;
                    }

                    return [
                        'id' => $user->id,
                        'name' => $user->name,
                        'email' => $user->email,
                        'role' => $user->role,
                        'status' => $user->status,
                        'phone' => $user->phone,
                        'gender' => $user->gender,
                        'theme' => $user->theme ?: 'light',
                        'avatar_url' => $user->avatar_url ?: null,
                        'initials' => $user->initials,
                        'avatar_color' => $user->avatar_color,
                        'is_online' => $user->isOnline(),
                        'rider_id' => $user->role === 'rider' ? $user->rider?->id : null,
                        'restaurant_id' => $user->role === 'restaurant' ? $user->restaurant?->id : null,
                        'created_at_human' => $user->created_at ? Carbon::parse($user->created_at)->format('M Y') : null,
                    ];
                },
            ],
            'unreadNotificationsCount' => fn () => $request->user()
                ? $request->user()->unreadNotifications()->count()
                : 0,
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'reorder_items' => fn () => $request->session()->get('reorder_items'),
            ],
            'branding' => function () {
                $config = SystemConfig::current();

                return [
                    'lightLogoUrl' => $config->light_logo_url,
                    'darkLogoUrl' => $config->dark_logo_url,
                    'logoUrl' => $config->logo_url,
                    'authCoverUrl' => $config->auth_cover_url,
                    'authLogoUrl' => $config->auth_logo_url,
                    'authRightCoverUrl' => $config->auth_right_cover_url,
                    'authRightLogoUrl' => $config->auth_right_logo_url,
                    'authKicker' => $config->auth_kicker,
                    'authHeadline' => $config->auth_headline,
                    'authSubheadline' => $config->auth_subheadline,
                    'authLeftColor' => $config->auth_left_color ?: '#18181b',
                    'authRightColor' => $config->auth_right_color ?: '#f8fafc',
                    'authOverlayOpacity' => $config->auth_overlay_opacity ?? 40,
                    'logoHeightPx' => $config->logo_height_px,
                    'hasLogo' => $config->hasLightLogo() || $config->hasDarkLogo() || $config->hasLogo(),
                    'aiIconHtml' => $config->ai_icon_html,
                    'aiIconSizePx' => $config->ai_icon_size_px,
                    'defaultDeliveryFee' => (float) ($config->default_delivery_fee ?? 0),
                    'gcashNumber' => $config->gcash_number,
                    'mayaNumber' => $config->maya_number,
                    'townAddress' => $config->town_address,
                    'townCenterLat' => (float) ($config->town_center_lat ?? 8.4822),
                    'townCenterLng' => (float) ($config->town_center_lng ?? 124.6472),
                ];
            },
        ];
    }
}
