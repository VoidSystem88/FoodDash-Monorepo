<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SystemConfig;
use Illuminate\Http\Request;

class ConfigController extends Controller
{
    private const BRANDING_DIR = 'branding';

    // ============================================
    // SYSTEM CONFIGURATION
    // ============================================

    public function update(Request $request)
    {
        $data = $request->validate([
            'town_address' => 'required|string|max:255',
            'gcash_number' => 'nullable|string|max:20',
            'maya_number' => 'nullable|string|max:20',
            'town_center_lat' => 'required|numeric',
            'town_center_lng' => 'required|numeric',
            'service_radius_km' => 'required|numeric|min:1',
            'default_delivery_fee' => 'required|numeric|min:0',
            'commission_rate' => 'required|numeric|min:0|max:50',
        ]);

        SystemConfig::current()->update($data);

        return back()->with('success', 'System configuration updated.');
    }

    // ============================================
    // MAIN LOGO (fallback)
    // ============================================

    public function uploadLogo(Request $request)
    {
        $request->validate([
            'logo' => 'required|image|mimes:png,jpg,jpeg,svg,webp|max:2048',
        ]);

        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->logo_path);

        $filename = $this->uploadBrandingFile($request->file('logo'), 'logo');

        $config->update(['logo_path' => $filename]);

        return back()->with('success', 'Logo uploaded successfully.');
    }

    public function removeLogo()
    {
        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->logo_path);
        $config->update(['logo_path' => null]);

        return back()->with('success', 'Logo removed. Default branding will be used.');
    }

    public function updateLogoSize(Request $request)
    {
        $data = $request->validate([
            'logo_height' => 'required|integer|min:24|max:60',
        ]);

        SystemConfig::current()->update($data);

        return back()->with('success', 'Logo size updated.');
    }

    // ============================================
    // LIGHT MODE LOGO
    // ============================================

    public function uploadLightLogo(Request $request)
    {
        $request->validate([
            'logo' => 'required|image|mimes:png,jpg,jpeg,svg,webp|max:2048',
        ]);

        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->light_logo_path);

        $filename = $this->uploadBrandingFile($request->file('logo'), 'light_logo');

        $config->update(['light_logo_path' => $filename]);

        return back()->with('success', 'Light mode logo uploaded.');
    }

    public function removeLightLogo()
    {
        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->light_logo_path);
        $config->update(['light_logo_path' => null]);

        return back()->with('success', 'Light mode logo removed.');
    }

    // ============================================
    // DARK MODE LOGO
    // ============================================

    public function uploadDarkLogo(Request $request)
    {
        $request->validate([
            'logo' => 'required|image|mimes:png,jpg,jpeg,svg,webp|max:2048',
        ]);

        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->dark_logo_path);

        $filename = $this->uploadBrandingFile($request->file('logo'), 'dark_logo');

        $config->update(['dark_logo_path' => $filename]);

        return back()->with('success', 'Dark mode logo uploaded.');
    }

    public function removeDarkLogo()
    {
        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->dark_logo_path);
        $config->update(['dark_logo_path' => null]);

        return back()->with('success', 'Dark mode logo removed.');
    }

    // ============================================
    // AUTH / LOGIN SHOWCASE BRANDING
    // ============================================

    public function uploadAuthCover(Request $request)
    {
        $request->validate([
            'auth_cover' => 'required|file|mimes:png,jpg,jpeg,webp,gif|max:10240',
        ]);

        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->auth_cover_path);

        $filename = $this->uploadBrandingFile($request->file('auth_cover'), 'auth_cover');

        $config->update(['auth_cover_path' => $filename]);

        return back()->with('success', 'Login cover image updated.');
    }

    public function removeAuthCover()
    {
        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->auth_cover_path);
        $config->update(['auth_cover_path' => null]);

        return back()->with('success', 'Login cover image removed.');
    }

    public function uploadAuthLogo(Request $request)
    {
        $request->validate([
            'auth_logo' => 'required|file|mimes:png,jpg,jpeg,svg,webp,gif|max:5120',
        ]);

        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->auth_logo_path);

        $filename = $this->uploadBrandingFile($request->file('auth_logo'), 'auth_logo');

        $config->update(['auth_logo_path' => $filename]);

        return back()->with('success', 'Login showcase logo updated.');
    }

    public function removeAuthLogo()
    {
        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->auth_logo_path);
        $config->update(['auth_logo_path' => null]);

        return back()->with('success', 'Login showcase logo removed.');
    }

    public function uploadAuthRightCover(Request $request)
    {
        $request->validate([
            'auth_right_cover' => 'required|file|mimes:png,jpg,jpeg,webp,gif|max:10240',
        ]);

        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->auth_right_cover_path);

        $filename = $this->uploadBrandingFile($request->file('auth_right_cover'), 'auth_right_cover');

        $config->update(['auth_right_cover_path' => $filename]);

        return back()->with('success', 'Right panel background image updated.');
    }

    public function removeAuthRightCover()
    {
        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->auth_right_cover_path);
        $config->update(['auth_right_cover_path' => null]);

        return back()->with('success', 'Right panel background image removed.');
    }

    public function uploadAuthRightLogo(Request $request)
    {
        $request->validate([
            'auth_right_logo' => 'required|file|mimes:png,jpg,jpeg,svg,webp,gif|max:5120',
        ]);

        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->auth_right_logo_path);

        $filename = $this->uploadBrandingFile($request->file('auth_right_logo'), 'auth_right_logo');

        $config->update(['auth_right_logo_path' => $filename]);

        return back()->with('success', 'Right panel logo updated.');
    }

    public function removeAuthRightLogo()
    {
        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->auth_right_logo_path);
        $config->update(['auth_right_logo_path' => null]);

        return back()->with('success', 'Right panel logo removed.');
    }

    public function updateAuthShowcaseText(Request $request)
    {
        $data = $request->validate([
            'auth_kicker' => 'nullable|string|max:80',
            'auth_headline' => 'nullable|string|max:120',
            'auth_subheadline' => 'nullable|string|max:500',
            'auth_left_color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'auth_right_color' => ['nullable', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'auth_overlay_opacity' => 'nullable|integer|min:0|max:85',
            'auth_cover' => 'nullable|file|mimes:png,jpg,jpeg,webp,gif|max:10240',
            'auth_logo' => 'nullable|file|mimes:png,jpg,jpeg,svg,webp,gif|max:5120',
            'auth_right_cover' => 'nullable|file|mimes:png,jpg,jpeg,webp,gif|max:10240',
            'auth_right_logo' => 'nullable|file|mimes:png,jpg,jpeg,svg,webp,gif|max:5120',
        ]);

        $config = SystemConfig::current();

        $updates = [
            'auth_kicker' => $data['auth_kicker'] ?: null,
            'auth_headline' => $data['auth_headline'] ?: null,
            'auth_subheadline' => $data['auth_subheadline'] ?: null,
            'auth_left_color' => $data['auth_left_color'] ?: null,
            'auth_right_color' => $data['auth_right_color'] ?: null,
            'auth_overlay_opacity' => isset($data['auth_overlay_opacity']) ? (int) $data['auth_overlay_opacity'] : null,
        ];

        foreach (['auth_cover', 'auth_logo', 'auth_right_cover', 'auth_right_logo'] as $field) {
            if ($request->hasFile($field)) {
                $col = $field . '_path';
                $this->deleteBrandingFile($config->{$col});
                $updates[$col] = $this->uploadBrandingFile($request->file($field), $field);
            }
        }

        $config->update($updates);

        return back()->with('success', 'Login & Register showcase updated.');
    }

    // ============================================
    // AI ICON
    // ============================================

    public function uploadAiIcon(Request $request)
    {
        $request->validate([
            'ai_icon' => 'required|image|mimes:png,jpg,jpeg,svg,webp|max:5120',
        ]);

        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->ai_icon_path);

        $filename = $this->uploadBrandingFile($request->file('ai_icon'), 'ai_icon');

        $config->update([
            'ai_icon_path' => $filename,
            'ai_icon_type' => 'custom',
        ]);

        return back()->with('success', 'AI icon uploaded.');
    }

    public function removeAiIcon()
    {
        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->ai_icon_path);

        $config->update([
            'ai_icon_path' => null,
            'ai_icon_type' => 'default',
        ]);

        return back()->with('success', 'AI icon reset to default.');
    }

    public function setAiIconPreset(Request $request)
    {
        $data = $request->validate([
            'preset' => 'required|in:default,sparkle,bot,chat,magic',
        ]);

        $config = SystemConfig::current();
        $this->deleteBrandingFile($config->ai_icon_path);

        $config->update([
            'ai_icon_path' => null,
            'ai_icon_type' => $data['preset'],
        ]);

        return back()->with('success', 'AI icon preset updated.');
    }

    public function updateAiIconSize(Request $request)
    {
        $data = $request->validate([
            'ai_icon_size' => 'required|integer|min:40|max:80',
        ]);

        SystemConfig::current()->update($data);

        return back()->with('success', 'AI icon size updated.');
    }

    // ============================================
    // HELPERS
    // ============================================

    /**
     * Upload a branding file (logo, ai_icon, etc.) and return the relative path.
     */
    private function uploadBrandingFile($file, string $prefix): string
    {
        $dir = storage_path('app/public/' . self::BRANDING_DIR);
        if (!file_exists($dir)) {
            mkdir($dir, 0755, true);
        }

        $extension = $file->getClientOriginalExtension();
        $filename = self::BRANDING_DIR . '/' . $prefix . '_' . uniqid() . '_' . time() . '.' . $extension;

        $file->move($dir, basename($filename));

        return $filename;
    }

    /**
     * Delete a branding file by relative path.
     */
    private function deleteBrandingFile(?string $relativePath): void
    {
        if (!$relativePath) return;

        $fullPath = storage_path('app/public/' . $relativePath);
        if (file_exists($fullPath)) {
            @unlink($fullPath);
        }
    }
}