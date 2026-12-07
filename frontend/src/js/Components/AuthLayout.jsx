import { useEffect, useRef, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';

function isLightHex(hex) {
    if (!hex || typeof hex !== 'string') return true;
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return true;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.65;
}

export default function AuthLayout({
    title,
    subtitle,
    children,
    cardFooter = null,
    showAllErrors = false,
    transitionDirection = 'up',
    authMode = null,
}) {
    const { url, props } = usePage();
    const { appName = 'FoodDash', branding = {}, flash = {}, errors = {} } = props;
    const formCardRef = useRef(null);
    const [isDesktop, setIsDesktop] = useState(() =>
        typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
    );

    useEffect(() => {
        localStorage.setItem('theme', 'light');
        document.documentElement.classList.remove('dark');
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        const mq = window.matchMedia('(min-width: 1024px)');
        const update = () => setIsDesktop(mq.matches);
        update();
        mq.addEventListener('change', update);
        return () => mq.removeEventListener('change', update);
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined' || window.innerWidth >= 1024) return;
        window.scrollTo({ top: 0, behavior: 'auto' });
        formCardRef.current?.scrollIntoView({ block: 'center', behavior: 'auto' });
    }, [url]);

    const errorList = Object.values(errors).flat().filter(Boolean);
    const showcaseLogoSrc =
        branding.authLogoUrl ||
        branding.lightLogoUrl ||
        branding.darkLogoUrl ||
        branding.logoUrl;
    const rightLogoSrc =
        branding.authRightLogoUrl ||
        branding.lightLogoUrl ||
        branding.logoUrl;

    const coverSrc = branding.authCoverUrl;
    const rightCoverSrc = branding.authRightCoverUrl;
    const logoHeight = Math.max(36, Math.min(64, branding.logoHeightPx || 44));

    const kicker = branding.authKicker || appName;
    const headline =
        branding.authHeadline || 'Fresh meals delivered fast to your door.';
    const subheadline =
        branding.authSubheadline ||
        'Discover local favorites, track riders live, and enjoy effortless checkout.';

    const leftColor = branding.authLeftColor || '#18181b';
    const rightColor = branding.authRightColor || '#f8fafc';
    const overlayOpacity =
        Math.max(0, Math.min(85, Number(branding.authOverlayOpacity ?? 40))) / 100;
    const rightIsLight = !rightCoverSrc && isLightHex(rightColor);

    const animationClass =
        transitionDirection === 'right'
            ? 'animate-auth-right'
            : transitionDirection === 'left'
              ? 'animate-auth-left'
              : 'animate-auth-up';

    return (
        <div className={`min-h-[100dvh] w-full grid grid-cols-1 ${isDesktop ? 'lg:grid-cols-2' : ''}`}>
            <Head title={title} />

            {/* LEFT PANEL: Desktop only — completely omitted on mobile/tablet */}
            {isDesktop && (
                <aside
                    className="hidden lg:flex relative overflow-hidden text-white flex-col justify-center px-8 py-12 sm:px-12 lg:px-16 lg:min-h-screen lg:sticky lg:top-0 lg:h-screen"
                    style={{ backgroundColor: leftColor }}
                >
                {coverSrc ? (
                    <img
                        src={coverSrc}
                        alt={`${appName} cover`}
                        className="absolute inset-0 w-full h-full object-cover object-center"
                    />
                ) : (
                    <>
                        <div className="absolute -top-24 -left-20 w-80 h-80 rounded-full bg-orange-500/20 blur-3xl pointer-events-none" />
                        <div className="absolute -bottom-28 -right-16 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl pointer-events-none" />
                    </>
                )}

                <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: `rgba(0, 0, 0, ${overlayOpacity})` }}
                />

                <div className="relative z-10 max-w-md mx-auto md:mx-0 w-full space-y-5">
                    <div>
                        <a
                            href="/restaurants"
                            className={`inline-flex items-center justify-center bg-white/95 backdrop-blur-md shadow-xl hover:scale-[1.03] transition-transform ${
                                showcaseLogoSrc
                                    ? 'rounded-2xl px-5 py-3'
                                    : 'w-20 h-20 rounded-2xl'
                            }`}
                            title={appName}
                        >
                            {showcaseLogoSrc ? (
                                <img
                                    src={showcaseLogoSrc}
                                    alt={appName}
                                    className="w-auto max-w-[190px] object-contain"
                                    style={{ height: `${logoHeight}px` }}
                                />
                            ) : (
                                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center text-white shadow-inner">
                                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                </div>
                            )}
                        </a>
                    </div>

                    <div className="space-y-3">
                        <p className="text-xs sm:text-sm font-bold uppercase tracking-[0.22em] text-orange-300/95">
                            {kicker}
                        </p>
                        <h2 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold leading-[1.15] tracking-tight text-white">
                            {headline}
                        </h2>
                        {subheadline && (
                            <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-md">
                                {subheadline}
                            </p>
                        )}
                    </div>
                </div>
                </aside>
            )}

            {/* RIGHT PANEL: Form card (only panel on mobile/tablet) */}
            <main
                className="relative overflow-hidden min-h-[100dvh] flex flex-col items-center justify-center px-3 py-3 sm:p-8 lg:p-12"
                style={{ backgroundColor: rightColor }}
            >
                {rightCoverSrc ? (
                    <>
                        <img
                            src={rightCoverSrc}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-br from-black/35 via-black/25 to-black/40 backdrop-blur-[2px] pointer-events-none" />
                    </>
                ) : (
                    <>
                        <div className="pointer-events-none absolute -top-24 -right-20 w-80 h-80 rounded-full bg-orange-300/35 blur-3xl" />
                        <div className="pointer-events-none absolute -bottom-24 -left-20 w-80 h-80 rounded-full bg-amber-200/40 blur-3xl" />
                        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full bg-rose-100/35 blur-3xl" />
                    </>
                )}

                <div
                    id="auth-form-card"
                    ref={formCardRef}
                    className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-xl rounded-2xl sm:rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,23,42,0.35)] border border-white/80 overflow-hidden"
                >
                    <div
                        key={url}
                        className={`p-4 sm:p-8 lg:p-9 ${animationClass}`}
                    >
                        {/* Dedicated Logo Space on Right Panel */}
                        <div className="flex items-center justify-between gap-2.5 mb-3 pb-2.5 sm:mb-6 sm:pb-4 border-b border-gray-100">
                            <a href="/restaurants" className="inline-flex items-center gap-2.5 group">
                                {rightLogoSrc ? (
                                    <img
                                        src={rightLogoSrc}
                                        alt={appName}
                                        className="h-7 sm:h-9 w-auto max-w-[150px] sm:max-w-[165px] object-contain"
                                    />
                                ) : (
                                    <>
                                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
                                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                            </svg>
                                        </div>
                                        <span className="font-bold text-lg tracking-tight text-gray-900">
                                            {appName}
                                        </span>
                                    </>
                                )}
                            </a>

                            {authMode && (
                                <div className="inline-flex p-1 rounded-xl bg-gray-100 border border-gray-200/80">
                                    <Link
                                        href="/login"
                                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all duration-200 ${
                                            authMode === 'login'
                                                ? 'bg-white text-gray-900 shadow-sm'
                                                : 'text-gray-500 hover:text-gray-800'
                                        }`}
                                    >
                                        Sign In
                                    </Link>
                                    <Link
                                        href="/register"
                                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all duration-200 ${
                                            authMode === 'register'
                                                ? 'bg-white text-orange-600 shadow-sm'
                                                : 'text-gray-500 hover:text-gray-800'
                                        }`}
                                    >
                                        Sign Up
                                    </Link>
                                </div>
                            )}
                        </div>

                        <div className="mb-3 sm:mb-6">
                            <h1 className="text-lg sm:text-3xl font-bold text-gray-900 tracking-tight">
                                {title}
                            </h1>
                            {subtitle && (
                                <p className="text-xs sm:text-sm text-gray-500 mt-0.5 sm:mt-1">{subtitle}</p>
                            )}
                        </div>

                        {flash.success && (
                            <div className="mb-5 p-3 bg-green-50 border border-green-200 text-green-800 rounded-xl text-sm flex items-start gap-2 animate-auth-reveal">
                                <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                <span>{flash.success}</span>
                            </div>
                        )}

                        {flash.error && (
                            <div className="mb-5 p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-sm flex items-start gap-2 animate-auth-reveal">
                                <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                                <span>{flash.error}</span>
                            </div>
                        )}

                        {errorList.length > 0 && (
                            <div className="mb-5 p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-sm flex items-start gap-2 animate-auth-reveal">
                                <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                                {showAllErrors && errorList.length > 1 ? (
                                    <ul className="list-disc list-inside space-y-0.5">
                                        {errorList.map((err, i) => (
                                            <li key={i}>{err}</li>
                                        ))}
                                    </ul>
                                ) : (
                                    <span>{errorList[0]}</span>
                                )}
                            </div>
                        )}

                        {children}
                    </div>

                    {cardFooter && (
                        <div className="px-4 sm:px-8 lg:px-9 py-2.5 sm:py-4 bg-gray-50/90 border-t border-gray-100 text-center">
                            {cardFooter}
                        </div>
                    )}
                </div>

                <p
                    className={`relative z-10 text-center text-[11px] sm:text-xs mt-2.5 sm:mt-5 font-medium ${
                        rightIsLight ? 'text-gray-500' : 'text-white/90 drop-shadow-sm'
                    }`}
                >
                    © {new Date().getFullYear()} {appName} · All rights reserved
                </p>
            </main>
        </div>
    );
}
