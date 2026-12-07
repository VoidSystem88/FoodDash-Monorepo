@extends('layouts.app')

@section('content')
<div class="max-w-7xl mx-auto">

    {{-- ============================================ --}}
    {{-- PAGE HEADER --}}
    {{-- ============================================ --}}
    <div class="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-6">
        <div>
            <h1 class="text-2xl font-bold text-gray-900 dark:text-neutral-100">Admin Settings</h1>
            <p class="text-sm text-gray-500 dark:text-neutral-400 mt-1">
                Manage branding and system configuration
            </p>
        </div>

        <a href="{{ route('admin.dashboard') }}"
           class="inline-flex items-center gap-2 text-sm text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white font-medium transition">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Dashboard
        </a>
    </div>

    {{-- ============================================ --}}
    {{-- ALERTS --}}
    {{-- ============================================ --}}
    @if (session('success'))
        <div class="mb-4 p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 rounded-lg text-sm flex items-center gap-2">
            <svg class="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
            {{ session('success') }}
        </div>
    @endif

    @if ($errors->any())
        <div class="mb-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 rounded-lg text-sm">
            {{ $errors->first() }}
        </div>
    @endif
{{-- ============================================ --}}
{{-- AI ICON CUSTOMIZER --}}
{{-- ============================================ --}}
<div class="bg-white dark:bg-dark-800 rounded-lg border border-gray-200 dark:border-dark-700 overflow-hidden mb-6 transition-colors"
     x-data="aiIconCustomizer()">

    <div class="px-5 py-3 border-b border-gray-100 dark:border-dark-700 flex items-center gap-2">
        <svg class="w-4 h-4 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
        <h2 class="text-sm font-semibold text-gray-900 dark:text-neutral-100">AI Assistant Icon</h2>
    </div>

    <div class="p-5 space-y-5">

        {{-- PREVIEW --}}
        <div class="flex items-center gap-5 p-5 bg-gray-50 dark:bg-dark-850 rounded-xl border border-gray-200 dark:border-dark-600">
            <div class="flex-shrink-0">
                <div class="rounded-full bg-gradient-to-br from-orange-500 to-orange-600 shadow-lg flex items-center justify-center relative"
                     :style="`width: ${currentSize}px; height: ${currentSize}px; box-shadow: 0 4px 16px rgba(249,115,22,0.4);`">
                    {!! $config->ai_icon_html !!}
                    <span style="position:absolute;top:2px;right:2px;width:12px;height:12px;background:#22c55e;border:2px solid white;border-radius:50%;"></span>
                </div>
            </div>
            <div class="flex-1 min-w-0">
                <p class="text-xs font-bold text-gray-900 dark:text-neutral-100 uppercase tracking-wide mb-1">
                    Live Preview
                </p>
                <p class="text-xs text-gray-500 dark:text-neutral-400">
                    Ganito ang makikita ng customers sa kanilang screen.
                </p>
                <p class="text-[10px] text-gray-400 dark:text-neutral-500 mt-1">
                    Type: <strong>{{ ucfirst($config->ai_icon_type) }}</strong> · Size: <strong x-text="currentSize"></strong>px
                </p>
            </div>
        </div>


        {{-- CUSTOM UPLOAD --}}
        <div>
            <label class="block text-xs font-semibold text-gray-700 dark:text-neutral-300 mb-2 uppercase tracking-wide">
            Upload Custom Icon
            </label>

            <form method="POST"
                  action="{{ route('admin.config.ai-icon.upload') }}"
                  enctype="multipart/form-data"
                  class="space-y-2">
                @csrf

                <input type="file"
                       name="ai_icon"
                       accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                       @change="validateFile($event)"
                       class="block w-full text-xs text-gray-700 dark:text-neutral-300
                              file:mr-3 file:py-2 file:px-4
                              file:rounded-lg file:border-0
                              file:text-xs file:font-medium
                              file:bg-gray-900 file:text-white
                              hover:file:bg-gray-800 dark:file:bg-dark-700
                              file:cursor-pointer
                              border border-gray-300 dark:border-dark-600 rounded-lg
                              focus:outline-none focus:ring-2 focus:ring-orange-500">

                <p class="text-[10px] text-gray-500 dark:text-neutral-400">
                    PNG, JPG, SVG, WebP · Max 5MB · Recommended: square transparent PNG
                </p>

                <p class="text-[10px] text-red-600" x-show="error" x-text="error"></p>

                <div class="flex gap-2 pt-1">
                    <button type="submit"
                            class="inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-2 rounded-lg text-xs font-medium shadow-sm hover:from-orange-600 hover:to-orange-700 transition">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                  d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        Upload
                    </button>
                </div>
            </form>

            {{-- REMOVE CUSTOM ICON --}}
            @if ($config->hasCustomAiIcon())
                <form method="POST"
                      action="{{ route('admin.config.ai-icon.remove') }}"
                      onsubmit="return confirm('Remove custom AI icon and reset to default?');"
                      class="mt-3 pt-3 border-t border-gray-100 dark:border-dark-700">
                    @csrf
                    @method('DELETE')
                    <button type="submit"
                            class="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-1.5 rounded-md text-xs font-medium transition">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        Remove Custom Icon
                    </button>
                </form>
            @endif
        </div>

        {{-- SIZE SLIDER --}}
        <div>
            <div class="flex justify-between items-center mb-2">
                <label class="text-xs font-semibold text-gray-700 dark:text-neutral-300 uppercase tracking-wide">
                    Icon Size
                </label>
                <span class="text-xs font-bold text-orange-600 dark:text-orange-400">
                    <span x-text="currentSize"></span>px
                </span>
            </div>

            <form method="POST" action="{{ route('admin.config.ai-icon.size') }}" class="space-y-3">
                @csrf

                <input type="range"
                       name="ai_icon_size"
                       min="40"
                       max="80"
                       step="2"
                       x-model="currentSize"
                       class="w-full h-2 bg-gray-200 dark:bg-dark-700 rounded-lg appearance-none cursor-pointer accent-orange-500">

                <div class="flex justify-between text-[10px] text-gray-400 dark:text-neutral-500">
                    <span>40px (small)</span>
                    <span>56px (default)</span>
                    <span>80px (large)</span>
                </div>

                <div class="flex gap-2">
                    <button type="submit"
                            class="inline-flex items-center gap-2 bg-gray-900 dark:bg-dark-700 text-white px-4 py-2 rounded-lg text-xs font-medium hover:bg-gray-800 dark:hover:bg-gray-600 transition">
                        <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                        </svg>
                        Apply Size
                    </button>
                    <button type="button"
                            @click="resetSize({{ $config->ai_icon_size ?? 56 }})"
                            class="inline-flex items-center gap-2 border border-gray-300 dark:border-dark-600 text-gray-700 dark:text-neutral-300 px-4 py-2 rounded-lg text-xs font-medium hover:bg-gray-50 dark:hover:bg-dark-850 transition">
                        Reset
                    </button>
                </div>
            </form>
        </div>
    </div>
</div>
    @php $config = \App\Models\SystemConfig::current(); @endphp

    {{-- ============================================ --}}
    {{-- BRANDING (LOGO CUSTOMIZER) --}}
    {{-- ============================================ --}}
    <div class="bg-white dark:bg-dark-800 rounded-lg border border-gray-200 dark:border-dark-700 overflow-hidden mb-6 transition-colors"
         x-data="logoCustomizer()">

        <div class="px-5 py-3 border-b border-gray-100 dark:border-dark-700 flex items-center gap-2">
            <svg class="w-4 h-4 text-gray-500 dark:text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <h2 class="text-sm font-semibold text-gray-900 dark:text-neutral-100">Branding</h2>
        </div>

        <div class="p-5">
            <p class="text-xs text-gray-500 dark:text-neutral-400 mb-5">
                Upload separate logos for light and dark mode. Recommended: transparent PNG or SVG, at least 200×60px.
            </p>

            {{-- ⭐ TWO LOGOS SIDE-BY-SIDE --}}
            <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">

                {{-- ============================================ --}}
                {{-- LIGHT MODE LOGO --}}
                {{-- ============================================ --}}
                <div class="border border-gray-200 dark:border-dark-600 rounded-xl overflow-hidden">

                    {{-- HEADER --}}
                    <div class="px-4 py-3 bg-gradient-to-r from-amber-50 to-white dark:from-amber-950/30 dark:to-dark-800 border-b border-gray-100 dark:border-dark-600 flex items-center gap-2">
                        <div class="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center flex-shrink-0">
                            <svg class="w-4 h-4 text-amber-600 dark:text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                      d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                            </svg>
                        </div>
                        <div>
                            <p class="text-xs font-bold text-gray-900 dark:text-neutral-100">Light Mode Logo</p>
                            <p class="text-[10px] text-gray-500 dark:text-neutral-400">Makikita sa bright background</p>
                        </div>
                    </div>

                    {{-- BODY --}}
                    <div class="p-4 space-y-4">

                        {{-- PREVIEW --}}
                        <div class="bg-white dark:bg-dark-800 rounded-lg border border-gray-200 dark:border-dark-600 p-4 text-center">
                            <p class="text-[10px] text-gray-400 dark:text-neutral-500 uppercase tracking-wider font-medium mb-2">Preview (Light BG)</p>

                            <div class="inline-block bg-white rounded-lg px-6 py-3 border border-gray-200">
                                @if ($config->hasLightLogo())
                                    <img src="{{ $config->light_logo_url }}"
                                         alt="Light logo"
                                         class="w-auto max-w-[180px] h-auto"
                                         style="height: {{ $config->logo_height_px }}px;">
                                @elseif ($config->hasLogo())
                                    <img src="{{ $config->logo_url }}"
                                         alt="Logo"
                                         class="w-auto max-w-[180px] h-auto"
                                         style="height: {{ $config->logo_height_px }}px;">
                                    <p class="text-[10px] text-amber-600 dark:text-amber-400 mt-2 italic">Using main logo</p>
                                @else
                                    <span class="font-semibold text-xl text-gray-400">
                                        {{ config('app.name', 'FoodDash') }}
                                    </span>
                                @endif
                            </div>
                        </div>

                        {{-- UPLOAD FORM --}}
                        <form method="POST"
                              action="{{ route('admin.config.light-logo.upload') }}"
                              enctype="multipart/form-data"
                              class="space-y-2">
                            @csrf

                            <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300">
                                {{ $config->hasLightLogo() ? 'Replace Light Logo' : 'Upload Light Logo' }}
                            </label>

                            <input type="file"
                                   name="logo"
                                   accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                                   @change="validateFile($event, 'lightError')"
                                   class="block w-full text-xs text-gray-700 dark:text-neutral-300
                                          file:mr-3 file:py-1.5 file:px-3
                                          file:rounded-md file:border-0
                                          file:text-xs file:font-medium
                                          file:bg-gray-900 file:text-white
                                          hover:file:bg-gray-800
                                          file:cursor-pointer
                                          border border-gray-300 dark:border-dark-600 rounded-md
                                          focus:outline-none focus:ring-2 focus:ring-gray-900">

                            <p class="text-[10px] text-gray-500 dark:text-neutral-400">
                                PNG, JPG, SVG, WebP · Max 2MB
                            </p>
                            <p class="text-[10px] text-red-600" x-show="lightError" x-text="lightError"></p>

                            <div class="flex gap-2 pt-1">
                                <button type="submit"
                                        class="inline-flex items-center gap-1.5 bg-gray-900 dark:bg-dark-700 text-white px-3.5 py-1.5 rounded-md text-xs font-medium hover:bg-gray-800 dark:hover:bg-gray-600 transition">
                                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                    </svg>
                                    {{ $config->hasLightLogo() ? 'Replace' : 'Upload' }}
                                </button>
                            </div>
                        </form>

                        {{-- REMOVE LIGHT LOGO --}}
                        @if ($config->hasLightLogo())
                            <form method="POST"
                                  action="{{ route('admin.config.light-logo.remove') }}"
                                  onsubmit="return confirm('Remove light mode logo?');"
                                  class="pt-3 border-t border-gray-100 dark:border-dark-600">
                                @csrf
                                @method('DELETE')
                                <button type="submit"
                                        class="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-1.5 rounded-md text-xs font-medium transition">
                                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                    Remove
                                </button>
                            </form>
                        @endif
                    </div>
                </div>

                {{-- ============================================ --}}
                {{-- DARK MODE LOGO --}}
                {{-- ============================================ --}}
                <div class="border border-gray-200 dark:border-dark-600 rounded-xl overflow-hidden">

                    {{-- HEADER --}}
                    <div class="px-4 py-3 bg-gradient-to-r from-indigo-50 to-white dark:from-indigo-950/30 dark:to-dark-800 border-b border-gray-100 dark:border-dark-600 flex items-center gap-2">
                        <div class="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center flex-shrink-0">
                            <svg class="w-4 h-4 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                      d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                            </svg>
                        </div>
                        <div>
                            <p class="text-xs font-bold text-gray-900 dark:text-neutral-100">Dark Mode Logo</p>
                            <p class="text-[10px] text-gray-500 dark:text-neutral-400">Makikita sa dark background</p>
                        </div>
                    </div>

                    {{-- BODY --}}
                    <div class="p-4 space-y-4">

                        {{-- PREVIEW --}}
                        <div class="bg-gray-900 rounded-lg border border-gray-700 p-4 text-center">
                            <p class="text-[10px] text-gray-400 uppercase tracking-wider font-medium mb-2">Preview (Dark BG)</p>

                            <div class="inline-block bg-gray-900 rounded-lg px-6 py-3 border border-gray-700">
                                @if ($config->hasDarkLogo())
                                    <img src="{{ $config->dark_logo_url }}"
                                         alt="Dark logo"
                                         class="w-auto max-w-[180px] h-auto"
                                         style="height: {{ $config->logo_height_px }}px;">
                                @elseif ($config->hasLogo())
                                    <img src="{{ $config->logo_url }}"
                                         alt="Logo"
                                         class="w-auto max-w-[180px] h-auto"
                                         style="height: {{ $config->logo_height_px }}px;">
                                    <p class="text-[10px] text-indigo-400 mt-2 italic">Using main logo</p>
                                @else
                                    <span class="font-semibold text-xl text-gray-400">
                                        {{ config('app.name', 'FoodDash') }}
                                    </span>
                                @endif
                            </div>
                        </div>

                        {{-- UPLOAD FORM --}}
                        <form method="POST"
                              action="{{ route('admin.config.dark-logo.upload') }}"
                              enctype="multipart/form-data"
                              class="space-y-2">
                            @csrf

                            <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300">
                                {{ $config->hasDarkLogo() ? 'Replace Dark Logo' : 'Upload Dark Logo' }}
                            </label>

                            <input type="file"
                                   name="logo"
                                   accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                                   @change="validateFile($event, 'darkError')"
                                   class="block w-full text-xs text-gray-700 dark:text-neutral-300
                                          file:mr-3 file:py-1.5 file:px-3
                                          file:rounded-md file:border-0
                                          file:text-xs file:font-medium
                                          file:bg-gray-900 file:text-white
                                          hover:file:bg-gray-800
                                          file:cursor-pointer
                                          border border-gray-300 dark:border-dark-600 rounded-md
                                          focus:outline-none focus:ring-2 focus:ring-gray-900">

                            <p class="text-[10px] text-gray-500 dark:text-neutral-400">
                                PNG, JPG, SVG, WebP · Max 2MB
                            </p>
                            <p class="text-[10px] text-red-600" x-show="darkError" x-text="darkError"></p>

                            <div class="flex gap-2 pt-1">
                                <button type="submit"
                                        class="inline-flex items-center gap-1.5 bg-gray-900 dark:bg-dark-700 text-white px-3.5 py-1.5 rounded-md text-xs font-medium hover:bg-gray-800 dark:hover:bg-gray-600 transition">
                                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                    </svg>
                                    {{ $config->hasDarkLogo() ? 'Replace' : 'Upload' }}
                                </button>
                            </div>
                        </form>

                        {{-- REMOVE DARK LOGO --}}
                        @if ($config->hasDarkLogo())
                            <form method="POST"
                                  action="{{ route('admin.config.dark-logo.remove') }}"
                                  onsubmit="return confirm('Remove dark mode logo?');"
                                  class="pt-3 border-t border-gray-100 dark:border-dark-600">
                                @csrf
                                @method('DELETE')
                                <button type="submit"
                                        class="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-1.5 rounded-md text-xs font-medium transition">
                                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                    Remove
                                </button>
                            </form>
                        @endif
                    </div>
                </div>
            </div>

            {{-- ============================================ --}}
            {{-- LOGO SIZE CONTROL (shared) --}}
            {{-- ============================================ --}}
            @if ($config->hasLogo() || $config->hasLightLogo() || $config->hasDarkLogo())
                <form method="POST"
                      action="{{ route('admin.config.logo.size') }}"
                      class="mt-6 pt-5 border-t border-gray-100 dark:border-dark-700 space-y-4">
                    @csrf

                    <div>
                        <div class="flex justify-between items-center mb-2">
                            <label class="text-xs font-medium text-gray-700 dark:text-neutral-300">
                                Logo Height (applies to both light & dark)
                            </label>
                            <span class="text-xs font-bold text-gray-900 dark:text-neutral-100">
                                <span x-text="currentSize"></span>px
                            </span>
                        </div>

                        <input type="range"
                               name="logo_height"
                               min="24"
                               max="60"
                               step="2"
                               x-model="currentSize"
                               class="w-full h-2 bg-gray-200 dark:bg-dark-700 rounded-lg appearance-none cursor-pointer accent-gray-900 dark:accent-gray-400">

                        <div class="flex justify-between text-[10px] text-gray-400 dark:text-neutral-500 mt-1">
                            <span>24px (small)</span>
                            <span>40px (default)</span>
                            <span>60px (large)</span>
                        </div>
                    </div>

                    <div class="flex gap-2">
                        <button type="submit"
                                class="inline-flex items-center gap-2 bg-gray-900 dark:bg-dark-700 text-white px-5 py-2 rounded-lg text-sm font-medium hover:bg-gray-800 dark:hover:bg-gray-600 transition">
                            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                            </svg>
                            Apply Size
                        </button>

                        <button type="button"
                                @click="resetSize({{ $config->logo_height_px }})"
                                class="inline-flex items-center gap-2 border border-gray-300 dark:border-dark-600 text-gray-700 dark:text-neutral-300 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-dark-850 transition">
                            Reset
                        </button>
                    </div>
                </form>
            @endif

            {{-- ============================================ --}}
            {{-- MAIN LOGO (fallback kung wala light/dark specific) --}}
            {{-- ============================================ --}}
            <div class="mt-6 pt-5 border-t border-gray-100 dark:border-dark-700">
                <div class="flex items-start gap-3 mb-4">
                    <div class="w-7 h-7 rounded-lg bg-gray-100 dark:bg-dark-700 flex items-center justify-center flex-shrink-0">
                        <svg class="w-4 h-4 text-gray-600 dark:text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <div>
                        <p class="text-xs font-bold text-gray-900 dark:text-neutral-100">Main Logo (Fallback)</p>
                        <p class="text-[10px] text-gray-500 dark:text-neutral-400">
                            Default logo to display when no light or dark logo is set.
                        </p>
                    </div>
                </div>

                @if ($config->hasLogo())
                    <div class="flex items-center gap-4 p-4 bg-gray-50 dark:bg-dark-850 rounded-lg border border-gray-200 dark:border-dark-600">
                        <div class="bg-white dark:bg-dark-800 rounded-lg px-4 py-2 border border-gray-200 dark:border-dark-600">
                            <img src="{{ $config->logo_url }}"
                                 alt="Main logo"
                                 class="w-auto max-w-[120px] h-auto"
                                 style="height: {{ min(30, $config->logo_height_px) }}px;">
                        </div>
                        <div class="flex-1 min-w-0">
                            <p class="text-xs text-gray-600 dark:text-neutral-400">
                                Active fallback logo. Replace or remove below.
                            </p>
                        </div>
                        <form method="POST"
                              action="{{ route('admin.config.logo.remove') }}"
                              onsubmit="return confirm('Remove the main logo?');"
                              class="flex-shrink-0">
                            @csrf
                            @method('DELETE')
                            <button type="submit"
                                    class="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-1.5 rounded-md text-xs font-medium transition">
                                <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                                Remove
                            </button>
                        </form>
                    </div>
                @else
                    <form method="POST"
                          action="{{ route('admin.config.logo.upload') }}"
                          enctype="multipart/form-data"
                          class="space-y-2">
                        @csrf
                        <input type="file"
                               name="logo"
                               accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                               @change="validateFile($event, 'mainError')"
                               class="block w-full text-xs text-gray-700 dark:text-neutral-300
                                      file:mr-3 file:py-1.5 file:px-3
                                      file:rounded-md file:border-0
                                      file:text-xs file:font-medium
                                      file:bg-gray-900 file:text-white
                                      hover:file:bg-gray-800
                                      file:cursor-pointer
                                      border border-gray-300 dark:border-dark-600 rounded-md
                                      focus:outline-none focus:ring-2 focus:ring-gray-900">
                        <p class="text-[10px] text-red-600" x-show="mainError" x-text="mainError"></p>
                        <button type="submit"
                                class="inline-flex items-center gap-1.5 bg-gray-900 dark:bg-dark-700 text-white px-3.5 py-1.5 rounded-md text-xs font-medium hover:bg-gray-800 dark:hover:bg-gray-600 transition">
                            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                      d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                            </svg>
                            Upload Main Logo
                        </button>
                    </form>
                @endif
            </div>
        </div>
    </div>

    {{-- ============================================ --}}
    {{-- LOGIN & REGISTER SHOWCASE (LEFT PANEL) --}}
    {{-- ============================================ --}}
    <div class="bg-white dark:bg-dark-800 rounded-lg border border-gray-200 dark:border-dark-700 overflow-hidden mb-6 transition-colors"
         x-data="authShowcaseCustomizer()">

        <div class="px-5 py-3 border-b border-gray-100 dark:border-dark-700 flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
                <svg class="w-4 h-4 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M4 5a1 1 0 011-1h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm6 0v14" />
                </svg>
                <h2 class="text-sm font-semibold text-gray-900 dark:text-neutral-100">Login &amp; Register Showcase</h2>
            </div>
            <span class="text-[11px] font-medium text-gray-500 dark:text-neutral-400">Left Cover &amp; Logo Space</span>
        </div>

        <div class="p-5 space-y-6">
            <p class="text-xs text-gray-500 dark:text-neutral-400">
                Customize the left-hand showcase panel on the Login and Create Account pages (background cover photo, featured logo space, and welcome text).
            </p>

            {{-- LIVE SPLIT PREVIEW --}}
            <div class="rounded-xl border border-gray-200 dark:border-dark-600 overflow-hidden bg-gray-100 dark:bg-dark-900">
                <div class="px-3 py-1.5 bg-gray-50 dark:bg-dark-850 border-b border-gray-200 dark:border-dark-600 flex items-center justify-between">
                    <span class="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-neutral-400">Live 2-Panel Preview (Full-Screen Split)</span>
                    <span class="text-[10px] text-gray-400 dark:text-neutral-500">Left Showcase + Right Login Panel</span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 min-h-[240px]">
                    {{-- Left Panel: Customizable Color / Cover + Logo Space + Kicker + Headline --}}
                    <div class="relative overflow-hidden text-white p-6 flex flex-col justify-center min-h-[210px]"
                         :style="`background-color: ${leftColor};`">
                        <template x-if="coverPreview">
                            <img :src="coverPreview" alt="Login Cover Preview" class="absolute inset-0 w-full h-full object-cover">
                        </template>
                        <div class="absolute inset-0"
                             :style="`background: rgba(0, 0, 0, ${overlayOpacity / 100});`"></div>

                        <div class="relative z-10 max-w-xs space-y-3">
                            {{-- Space for Logo --}}
                            <div class="inline-flex items-center justify-center rounded-full bg-white shadow-md p-2.5 min-w-[52px] min-h-[52px]">
                                <template x-if="logoPreview">
                                    <img :src="logoPreview" alt="Auth Logo Preview" class="h-8 w-auto max-w-[110px] object-contain">
                                </template>
                                <template x-if="!logoPreview">
                                    <svg class="w-7 h-7 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                                        <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                </template>
                            </div>

                            <p class="text-[10px] font-bold uppercase tracking-[0.2em] text-white/80"
                               x-text="kicker || defaultKicker"></p>
                            <p class="text-base font-extrabold leading-snug line-clamp-2"
                               x-text="headline || defaultHeadline"></p>
                            <p class="text-[11px] text-white/80 line-clamp-2"
                               x-text="subheadline || defaultSubheadline"></p>
                        </div>
                    </div>

                    {{-- Right Panel: Customizable Background/Image + Floating White Login Card with Logo Space --}}
                    <div class="relative overflow-hidden p-5 flex items-center justify-center min-h-[210px]"
                         :style="`background-color: ${rightColor};`">
                        <template x-if="rightCoverPreview">
                            <img :src="rightCoverPreview" alt="Right Background Preview" class="absolute inset-0 w-full h-full object-cover">
                        </template>
                        <template x-if="rightCoverPreview">
                            <div class="absolute inset-0 bg-black/25 backdrop-blur-[1px]"></div>
                        </template>
                        <template x-if="!rightCoverPreview">
                            <div class="absolute -top-8 -right-8 w-28 h-28 rounded-full bg-orange-300/30 blur-xl pointer-events-none"></div>
                        </template>

                        <div class="w-full max-w-[215px] bg-white/95 rounded-2xl shadow-xl border border-black/5 p-4 space-y-2.5 relative z-10">
                            {{-- Right Card Logo Space --}}
                            <div class="flex items-center gap-2 pb-1 border-b border-gray-100">
                                <template x-if="rightLogoPreview">
                                    <img :src="rightLogoPreview" alt="Right Logo Preview" class="h-5 w-auto max-w-[90px] object-contain">
                                </template>
                                <template x-if="!rightLogoPreview">
                                    <div class="flex items-center gap-1.5">
                                        <span class="w-5 h-5 rounded-md bg-gradient-to-br from-orange-500 to-orange-600 inline-flex items-center justify-center text-white text-[9px] font-bold">F</span>
                                        <span class="text-[11px] font-bold text-gray-800">{{ config('app.name', 'FoodDash') }}</span>
                                    </div>
                                </template>
                            </div>
                            <div class="h-3.5 w-16 bg-gray-800 rounded"></div>
                            <div class="h-2 w-28 bg-gray-200 rounded"></div>
                            <div class="h-7 w-full border border-gray-200 rounded-xl bg-gray-50 mt-2"></div>
                            <div class="h-7 w-full border border-gray-200 rounded-xl bg-gray-50"></div>
                            <div class="h-7 w-full rounded-xl bg-gradient-to-r from-orange-500 to-orange-600"></div>
                        </div>
                    </div>
                </div>
            </div>

            {{-- UNIFIED SHOWCASE FORM (SAVES ALL IMAGES + COLORS + TEXT TOGETHER) --}}
            <form method="POST"
                  action="{{ route('admin.config.auth-text.update') }}"
                  enctype="multipart/form-data"
                  class="space-y-6">
                @csrf

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">

                    {{-- LEFT COVER PHOTO --}}
                    <div class="border border-gray-200 dark:border-dark-600 rounded-xl overflow-hidden">
                        <div class="px-4 py-3 bg-gradient-to-r from-orange-50 to-white dark:from-orange-950/30 dark:to-dark-800 border-b border-gray-100 dark:border-dark-600 flex items-center gap-2">
                            <div class="w-7 h-7 rounded-lg bg-orange-100 dark:bg-orange-900/40 flex items-center justify-center flex-shrink-0">
                                <svg class="w-4 h-4 text-orange-600 dark:text-orange-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <div>
                                <p class="text-xs font-bold text-gray-900 dark:text-neutral-100">Cover Photo (Left Background)</p>
                                <p class="text-[10px] text-gray-500 dark:text-neutral-400">Appears behind the left logo &amp; tagline</p>
                            </div>
                        </div>

                        <div class="p-4 space-y-3">
                            <input type="file"
                                   name="auth_cover"
                                   accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                                   @change="onCoverSelected($event)"
                                   class="block w-full text-xs text-gray-700 dark:text-neutral-300
                                          file:mr-3 file:py-1.5 file:px-3
                                          file:rounded-md file:border-0
                                          file:text-xs file:font-medium
                                          file:bg-gray-900 file:text-white
                                          hover:file:bg-gray-800
                                          file:cursor-pointer
                                          border border-gray-300 dark:border-dark-600 rounded-md
                                          focus:outline-none focus:ring-2 focus:ring-orange-500">
                            <p class="text-[10px] text-gray-500 dark:text-neutral-400">
                                PNG, JPG, WebP · Max 10MB
                            </p>
                            <p class="text-[10px] text-red-600" x-show="coverError" x-text="coverError"></p>

                            <div class="flex flex-wrap items-center gap-2 pt-1">
                                <button type="submit"
                                        class="inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-3.5 py-1.5 rounded-md text-xs font-medium hover:from-orange-600 hover:to-orange-700 transition">
                                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                    </svg>
                                    {{ $config->hasAuthCover() ? 'Replace & Save' : 'Upload & Save' }}
                                </button>

                                @if ($config->hasAuthCover())
                                    <button type="submit"
                                            form="remove-auth-cover-form"
                                            onclick="return confirm('Remove login background cover image?');"
                                            class="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-1.5 rounded-md text-xs font-medium transition">
                                        Remove
                                    </button>
                                @endif
                            </div>
                        </div>
                    </div>

                    {{-- LEFT PANEL LOGO --}}
                    <div class="border border-gray-200 dark:border-dark-600 rounded-xl overflow-hidden">
                        <div class="px-4 py-3 bg-gradient-to-r from-zinc-100 to-white dark:from-dark-850 dark:to-dark-800 border-b border-gray-100 dark:border-dark-600 flex items-center gap-2">
                            <div class="w-7 h-7 rounded-lg bg-zinc-200 dark:bg-dark-700 flex items-center justify-center flex-shrink-0">
                                <svg class="w-4 h-4 text-zinc-700 dark:text-neutral-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                          d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                                </svg>
                            </div>
                            <div>
                                <p class="text-xs font-bold text-gray-900 dark:text-neutral-100">Showcase Logo (Left Panel)</p>
                                <p class="text-[10px] text-gray-500 dark:text-neutral-400">Optional override; falls back to site logo if empty</p>
                            </div>
                        </div>

                        <div class="p-4 space-y-3">
                            <input type="file"
                                   name="auth_logo"
                                   accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp,image/gif"
                                   @change="onLogoSelected($event)"
                                   class="block w-full text-xs text-gray-700 dark:text-neutral-300
                                          file:mr-3 file:py-1.5 file:px-3
                                          file:rounded-md file:border-0
                                          file:text-xs file:font-medium
                                          file:bg-gray-900 file:text-white
                                          hover:file:bg-gray-800
                                          file:cursor-pointer
                                          border border-gray-300 dark:border-dark-600 rounded-md
                                          focus:outline-none focus:ring-2 focus:ring-gray-900">
                            <p class="text-[10px] text-gray-500 dark:text-neutral-400">
                                PNG, JPG, SVG, WebP · Max 5MB
                            </p>
                            <p class="text-[10px] text-red-600" x-show="logoError" x-text="logoError"></p>

                            <div class="flex flex-wrap items-center gap-2 pt-1">
                                <button type="submit"
                                        class="inline-flex items-center gap-1.5 bg-gray-900 dark:bg-dark-700 text-white px-3.5 py-1.5 rounded-md text-xs font-medium hover:bg-gray-800 dark:hover:bg-gray-600 transition">
                                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                    </svg>
                                    {{ $config->hasAuthLogo() ? 'Replace & Save' : 'Upload & Save' }}
                                </button>

                                @if ($config->hasAuthLogo())
                                    <button type="submit"
                                            form="remove-auth-logo-form"
                                            onclick="return confirm('Remove custom login showcase logo?');"
                                            class="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-1.5 rounded-md text-xs font-medium transition">
                                        Remove
                                    </button>
                                @endif
                            </div>
                        </div>
                    </div>
                </div>

                {{-- RIGHT PANEL BACKGROUND & LOGO UPLOADERS --}}
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">

                    {{-- RIGHT PANEL BACKGROUND IMAGE --}}
                    <div class="border border-gray-200 dark:border-dark-600 rounded-xl overflow-hidden">
                        <div class="px-4 py-3 bg-gradient-to-r from-rose-50 to-white dark:from-rose-950/30 dark:to-dark-800 border-b border-gray-100 dark:border-dark-600 flex items-center gap-2">
                            <div class="w-7 h-7 rounded-lg bg-rose-100 dark:bg-rose-900/40 flex items-center justify-center flex-shrink-0">
                                <svg class="w-4 h-4 text-rose-600 dark:text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                            </div>
                            <div>
                                <p class="text-xs font-bold text-gray-900 dark:text-neutral-100">Right Panel Background Image</p>
                                <p class="text-[10px] text-gray-500 dark:text-neutral-400">Appears behind the floating Login / Register card</p>
                            </div>
                        </div>

                        <div class="p-4 space-y-3">
                            <input type="file"
                                   name="auth_right_cover"
                                   accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                                   @change="onRightCoverSelected($event)"
                                   class="block w-full text-xs text-gray-700 dark:text-neutral-300
                                          file:mr-3 file:py-1.5 file:px-3
                                          file:rounded-md file:border-0
                                          file:text-xs file:font-medium
                                          file:bg-gray-900 file:text-white
                                          hover:file:bg-gray-800
                                          file:cursor-pointer
                                          border border-gray-300 dark:border-dark-600 rounded-md
                                          focus:outline-none focus:ring-2 focus:ring-orange-500">
                            <p class="text-[10px] text-gray-500 dark:text-neutral-400">
                                PNG, JPG, WebP · Max 10MB
                            </p>
                            <p class="text-[10px] text-red-600" x-show="rightCoverError" x-text="rightCoverError"></p>

                            <div class="flex flex-wrap items-center gap-2 pt-1">
                                <button type="submit"
                                        class="inline-flex items-center gap-1.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-3.5 py-1.5 rounded-md text-xs font-medium hover:from-orange-600 hover:to-orange-700 transition">
                                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                    </svg>
                                    {{ $config->hasAuthRightCover() ? 'Replace & Save' : 'Upload & Save' }}
                                </button>

                                @if ($config->hasAuthRightCover())
                                    <button type="submit"
                                            form="remove-auth-right-cover-form"
                                            onclick="return confirm('Remove right panel background image?');"
                                            class="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-1.5 rounded-md text-xs font-medium transition">
                                        Remove
                                    </button>
                                @endif
                            </div>
                        </div>
                    </div>

                    {{-- RIGHT PANEL LOGO --}}
                    <div class="border border-gray-200 dark:border-dark-600 rounded-xl overflow-hidden">
                        <div class="px-4 py-3 bg-gradient-to-r from-amber-50 to-white dark:from-amber-950/30 dark:to-dark-800 border-b border-gray-100 dark:border-dark-600 flex items-center gap-2">
                            <div class="w-7 h-7 rounded-lg bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center flex-shrink-0">
                                <svg class="w-4 h-4 text-amber-600 dark:text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                          d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                                </svg>
                            </div>
                            <div>
                                <p class="text-xs font-bold text-gray-900 dark:text-neutral-100">Right Card Logo</p>
                                <p class="text-[10px] text-gray-500 dark:text-neutral-400">Shown at the top of the Login card (falls back to light logo)</p>
                            </div>
                        </div>

                        <div class="p-4 space-y-3">
                            <input type="file"
                                   name="auth_right_logo"
                                   accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp,image/gif"
                                   @change="onRightLogoSelected($event)"
                                   class="block w-full text-xs text-gray-700 dark:text-neutral-300
                                          file:mr-3 file:py-1.5 file:px-3
                                          file:rounded-md file:border-0
                                          file:text-xs file:font-medium
                                          file:bg-gray-900 file:text-white
                                          hover:file:bg-gray-800
                                          file:cursor-pointer
                                          border border-gray-300 dark:border-dark-600 rounded-md
                                          focus:outline-none focus:ring-2 focus:ring-gray-900">
                            <p class="text-[10px] text-gray-500 dark:text-neutral-400">
                                PNG, JPG, SVG, WebP · Max 5MB
                            </p>
                            <p class="text-[10px] text-red-600" x-show="rightLogoError" x-text="rightLogoError"></p>

                            <div class="flex flex-wrap items-center gap-2 pt-1">
                                <button type="submit"
                                        class="inline-flex items-center gap-1.5 bg-gray-900 dark:bg-dark-700 text-white px-3.5 py-1.5 rounded-md text-xs font-medium hover:bg-gray-800 dark:hover:bg-gray-600 transition">
                                    <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                                    </svg>
                                    {{ $config->hasAuthRightLogo() ? 'Replace & Save' : 'Upload & Save' }}
                                </button>

                                @if ($config->hasAuthRightLogo())
                                    <button type="submit"
                                            form="remove-auth-right-logo-form"
                                            onclick="return confirm('Remove right card logo?');"
                                            class="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 border border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-950/30 px-3 py-1.5 rounded-md text-xs font-medium transition">
                                        Remove
                                    </button>
                                @endif
                            </div>
                        </div>
                    </div>
                </div>

                {{-- LEFT & RIGHT PANEL COLORS, OVERLAY & COPY --}}
                <div class="pt-4 border-t border-gray-100 dark:border-dark-700 space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1">
                                Left Panel Color (Behind Cover/Text)
                            </label>
                            <div class="flex items-center gap-2">
                                <input type="color"
                                       name="auth_left_color"
                                       x-model="leftColor"
                                       class="h-9 w-12 rounded border border-gray-300 dark:border-dark-600 cursor-pointer bg-transparent p-0.5">
                                <input type="text"
                                       x-model="leftColor"
                                       maxlength="7"
                                       class="flex-1 border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-2.5 py-1.5 text-xs font-mono">
                            </div>
                            <div class="flex gap-1.5 mt-1.5">
                                @foreach (['#18181b', '#0f172a', '#292524', '#9a3412', '#1e293b'] as $presetLeft)
                                    <button type="button" @click="leftColor = '{{ $presetLeft }}'"
                                            class="w-5 h-5 rounded-full border border-white/40 shadow-sm"
                                            style="background-color: {{ $presetLeft }};" title="{{ $presetLeft }}"></button>
                                @endforeach
                            </div>
                        </div>

                        <div>
                            <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1">
                                Right Panel Backdrop Color
                            </label>
                            <div class="flex items-center gap-2">
                                <input type="color"
                                       name="auth_right_color"
                                       x-model="rightColor"
                                       class="h-9 w-12 rounded border border-gray-300 dark:border-dark-600 cursor-pointer bg-transparent p-0.5">
                                <input type="text"
                                       x-model="rightColor"
                                       maxlength="7"
                                       class="flex-1 border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-2.5 py-1.5 text-xs font-mono">
                            </div>
                            <div class="flex gap-1.5 mt-1.5">
                                @foreach (['#f8fafc', '#fafaf9', '#fff7ed', '#f1f5f9', '#18181b'] as $presetRight)
                                    <button type="button" @click="rightColor = '{{ $presetRight }}'"
                                            class="w-5 h-5 rounded-full border border-gray-300/60 shadow-sm"
                                            style="background-color: {{ $presetRight }};" title="{{ $presetRight }}"></button>
                                @endforeach
                            </div>
                        </div>

                        <div>
                            <div class="flex justify-between items-center mb-1">
                                <label class="text-xs font-medium text-gray-700 dark:text-neutral-300">
                                    Cover Dark Overlay
                                </label>
                                <span class="text-xs font-bold text-orange-600 dark:text-orange-400">
                                    <span x-text="overlayOpacity"></span>%
                                </span>
                            </div>
                            <input type="range"
                                   name="auth_overlay_opacity"
                                   min="0"
                                   max="85"
                                   step="5"
                                   x-model="overlayOpacity"
                                   class="w-full h-2 mt-2 bg-gray-200 dark:bg-dark-700 rounded-lg appearance-none cursor-pointer accent-orange-500">
                            <div class="flex justify-between text-[10px] text-gray-400 mt-1">
                                <span>0% (Clear)</span>
                                <span>40%</span>
                                <span>85% (Dark)</span>
                            </div>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1">
                                Kicker Label (e.g. SHOWCASE)
                            </label>
                            <input type="text"
                                   name="auth_kicker"
                                   x-model="kicker"
                                   maxlength="80"
                                   placeholder="FOODDASH"
                                   class="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1">
                                Showcase Headline
                            </label>
                            <input type="text"
                                   name="auth_headline"
                                   x-model="headline"
                                   maxlength="120"
                                   placeholder="Fresh meals delivered fast to your door."
                                   class="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent">
                        </div>
                        <div>
                            <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1">
                                Showcase Subtitle
                            </label>
                            <input type="text"
                                   name="auth_subheadline"
                                   x-model="subheadline"
                                   maxlength="500"
                                   placeholder="Discover local favorites, track riders live, and enjoy effortless checkout."
                                   class="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-orange-500 focus:border-transparent">
                        </div>
                    </div>

                    <div>
                        <button type="submit"
                                class="inline-flex items-center gap-2 bg-gray-900 dark:bg-dark-700 text-white px-5 py-2.5 rounded-lg text-xs font-semibold hover:bg-gray-800 dark:hover:bg-gray-600 transition">
                            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                            </svg>
                            Save All Showcase Images, Style &amp; Text
                        </button>
                    </div>
                </div>
            </form>

            {{-- STANDALONE DELETE FORMS (NOT NESTED) --}}
            <form id="remove-auth-cover-form" method="POST" action="{{ route('admin.config.auth-cover.remove') }}" class="hidden">
                @csrf
                @method('DELETE')
            </form>
            <form id="remove-auth-logo-form" method="POST" action="{{ route('admin.config.auth-logo.remove') }}" class="hidden">
                @csrf
                @method('DELETE')
            </form>
            <form id="remove-auth-right-cover-form" method="POST" action="{{ route('admin.config.auth-right-cover.remove') }}" class="hidden">
                @csrf
                @method('DELETE')
            </form>
            <form id="remove-auth-right-logo-form" method="POST" action="{{ route('admin.config.auth-right-logo.remove') }}" class="hidden">
                @csrf
                @method('DELETE')
            </form>
        </div>
    </div>

    {{-- ============================================ --}}
    {{-- SYSTEM CONFIGURATION --}}
    {{-- ============================================ --}}
    <div class="bg-white dark:bg-dark-800 rounded-lg border border-gray-200 dark:border-dark-700 overflow-hidden transition-colors"
         x-data="townConfig()">

        <div class="px-5 py-3 border-b border-gray-100 dark:border-dark-700 flex items-center gap-2">
            <svg class="w-4 h-4 text-gray-500 dark:text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                      d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <h2 class="text-sm font-semibold text-gray-900 dark:text-neutral-100">System Configuration</h2>
        </div>

        <form method="POST" action="{{ route('admin.config.update') }}" class="p-5 space-y-4">
            @csrf

            {{-- TOWN ADDRESS --}}
            <div>
                <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1.5">
                    Town / City
                </label>
                <input type="text"
                       x-model="townAddress"
                       @input.debounce.800ms="geocode()"
                       placeholder="e.g. Cagayan de Oro City"
                       class="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent">

                <div class="mt-1.5 text-xs">
                    <template x-if="geocoding">
                        <span class="text-gray-500 dark:text-neutral-400 flex items-center gap-1.5">
                            <svg class="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                            </svg>
                            Looking up location...
                        </span>
                    </template>
                    <template x-if="!geocoding && lat && lng">
                        <span class="text-green-600 dark:text-green-400 flex items-center gap-1">
                            <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                            </svg>
                            Location set
                        </span>
                    </template>
                    <template x-if="!geocoding && (!lat || !lng) && townAddress.length >= 3">
                        <span class="text-red-600">Please enter a valid town or city</span>
                    </template>
                </div>
            </div>

            {{-- HIDDEN LAT/LNG --}}
            <input type="hidden" name="town_address" :value="townAddress">
            <input type="hidden" name="town_center_lat" :value="lat">
            <input type="hidden" name="town_center_lng" :value="lng">

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                    <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1.5">
                        Service Radius (km)
                    </label>
                    <input type="number" step="0.1" name="service_radius_km"
                           value="{{ $config->service_radius_km }}"
                           class="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent">
                </div>
                <div>
                    <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1.5">
                        Default Delivery Fee (₱)
                    </label>
                    <input type="number" step="0.01" name="default_delivery_fee"
                           value="{{ $config->default_delivery_fee }}"
                           class="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent">
                </div>
                <div>
                    <label class="block text-xs font-medium text-gray-700 dark:text-neutral-300 mb-1.5">
                        Platform Commission (%)
                    </label>
                    <div class="relative">
                        <input type="number" step="0.1" min="0" max="50" name="commission_rate"
                               value="{{ $config->commission_rate ?? 10 }}"
                               class="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg pl-3 pr-10 py-2 text-sm focus:ring-2 focus:ring-gray-900 focus:border-transparent">
                        <span class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-neutral-500 text-sm font-medium">%</span>
                    </div>
                    <p class="text-[10px] text-gray-400 dark:text-neutral-500 mt-1">
                        FoodDash earns {{ $config->commission_rate ?? 10 }}% of every food order
                    </p>
                </div>
            </div>

            <div class="pt-2">
                <button type="submit"
                        :disabled="!lat || !lng"
                        :class="(!lat || !lng) ? 'opacity-40 cursor-not-allowed' : 'hover:bg-gray-800 dark:hover:bg-gray-600'"
                        class="inline-flex items-center gap-2 bg-gray-900 dark:bg-dark-700 text-white px-5 py-2 rounded-lg text-sm font-medium transition">
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                    </svg>
                    Save Configuration
                </button>
            </div>
        </form>
    </div>

</div>
@endsection

@push('scripts')
<script>
function logoCustomizer() {
    return {
        lightError: '',
        darkError: '',
        mainError: '',
        currentSize: {{ \App\Models\SystemConfig::current()->logo_height_px }},

        validateFile(event, errorField) {
            this[errorField] = '';
            const file = event.target.files[0];
            if (!file) return;

            if (file.size > 2 * 1024 * 1024) {
                this[errorField] = 'File is too large. Maximum 2MB.';
                event.target.value = '';
                return;
            }

            const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp'];
            if (!allowed.includes(file.type)) {
                this[errorField] = 'Invalid file type. Use PNG, JPG, SVG, or WebP.';
                event.target.value = '';
                return;
            }
        },

        resetSize(defaultSize) {
            this.currentSize = defaultSize;
        }
    }
}

function townConfig() {
    return {
        townAddress: '{{ \App\Models\SystemConfig::current()->town_address ?? "Cagayan de Oro City" }}',
        lat: '{{ \App\Models\SystemConfig::current()->town_center_lat }}',
        lng: '{{ \App\Models\SystemConfig::current()->town_center_lng }}',
        geocoding: false,

        async geocode() {
            if (!this.townAddress || this.townAddress.length < 3) {
                this.lat = '';
                this.lng = '';
                return;
            }

            this.geocoding = true;

            try {
                const res = await fetch(
                    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(this.townAddress)}&limit=1`,
                    { headers: { 'Accept-Language': 'en' } }
                );
                const data = await res.json();

                if (data && data.length > 0) {
                    this.lat = data[0].lat;
                    this.lng = data[0].lon;
                } else {
                    this.lat = '';
                    this.lng = '';
                }
            } catch (err) {
                console.warn('Geocoding failed:', err);
                this.lat = '';
                this.lng = '';
            }

            this.geocoding = false;
        }
    }
}
function aiIconCustomizer() {
    return {
        error: '',
        currentSize: {{ \App\Models\SystemConfig::current()->ai_icon_size ?? 56 }},

        validateFile(event) {
            this.error = '';
            const file = event.target.files[0];
            if (!file) return;

            if (file.size > 5 * 1024 * 1024) {
                this.error = 'File is too large. Maximum 5MB.';
                event.target.value = '';
                return;
            }

            const allowed = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/webp'];
            if (!allowed.includes(file.type)) {
                this.error = 'Invalid file type. Use PNG, JPG, SVG, or WebP.';
                event.target.value = '';
                return;
            }
        },

        resetSize(defaultSize) {
            this.currentSize = defaultSize;
        }
    }
}

function authShowcaseCustomizer() {
    return {
        coverPreview: @json($config->auth_cover_url ?? ''),
        logoPreview: @json($config->auth_logo_url ?? ($config->dark_logo_url ?? ($config->light_logo_url ?? ($config->logo_url ?? '')))),
        rightCoverPreview: @json($config->auth_right_cover_url ?? ''),
        rightLogoPreview: @json($config->auth_right_logo_url ?? ($config->light_logo_url ?? ($config->logo_url ?? ''))),
        kicker: @json($config->auth_kicker ?? ''),
        headline: @json($config->auth_headline ?? ''),
        subheadline: @json($config->auth_subheadline ?? ''),
        leftColor: @json($config->auth_left_color ?: '#18181b'),
        rightColor: @json($config->auth_right_color ?: '#f8fafc'),
        overlayOpacity: {{ (int) ($config->auth_overlay_opacity ?? 40) }},
        defaultKicker: '{{ strtoupper(config('app.name', 'FoodDash')) }}',
        defaultHeadline: 'Fresh meals delivered fast to your door.',
        defaultSubheadline: 'Discover local favorites, track riders live, and enjoy effortless checkout.',
        coverError: '',
        logoError: '',
        rightCoverError: '',
        rightLogoError: '',

        onCoverSelected(event) {
            this.coverError = '';
            const file = event.target.files[0];
            if (!file) return;

            if (file.size > 10 * 1024 * 1024) {
                this.coverError = 'File is too large. Maximum 10MB.';
                event.target.value = '';
                return;
            }

            this.coverPreview = URL.createObjectURL(file);
        },

        onLogoSelected(event) {
            this.logoError = '';
            const file = event.target.files[0];
            if (!file) return;

            if (file.size > 5 * 1024 * 1024) {
                this.logoError = 'File is too large. Maximum 5MB.';
                event.target.value = '';
                return;
            }

            this.logoPreview = URL.createObjectURL(file);
        },

        onRightCoverSelected(event) {
            this.rightCoverError = '';
            const file = event.target.files[0];
            if (!file) return;

            if (file.size > 10 * 1024 * 1024) {
                this.rightCoverError = 'File is too large. Maximum 10MB.';
                event.target.value = '';
                return;
            }

            this.rightCoverPreview = URL.createObjectURL(file);
        },

        onRightLogoSelected(event) {
            this.rightLogoError = '';
            const file = event.target.files[0];
            if (!file) return;

            if (file.size > 5 * 1024 * 1024) {
                this.rightLogoError = 'File is too large. Maximum 5MB.';
                event.target.value = '';
                return;
            }

            this.rightLogoPreview = URL.createObjectURL(file);
        }
    }
}
</script>
@endpush