import { useEffect, useRef, useState } from 'react';

function isRunningInsideAppWrapper() {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator?.userAgent || '';
    if (ua.includes('DashBiteApp')) return true;
    if (window.matchMedia?.('(display-mode: standalone)')?.matches) return true;
    if (window.navigator?.standalone === true) return true;
    if (document.referrer && document.referrer.startsWith('android-app://')) return true;
    return false;
}

export default function FloatingAppDownload({ hasBottomNav = false }) {
    const [hiddenByEnv, setHiddenByEnv] = useState(true);
    const [dismissed, setDismissed] = useState(false);
    const [scrollVisible, setScrollVisible] = useState(true);
    const lastScrollYRef = useRef(0);

    useEffect(() => {
        setHiddenByEnv(isRunningInsideAppWrapper());
    }, []);

    useEffect(() => {
        if (hiddenByEnv || dismissed) return undefined;

        lastScrollYRef.current = window.scrollY || 0;

        const onScroll = () => {
            const currentY = Math.max(0, window.scrollY || 0);
            const delta = currentY - lastScrollYRef.current;

            if (currentY <= 24) {
                setScrollVisible(true);
            } else if (delta > 8 && currentY > 48) {
                setScrollVisible(false);
            } else if (delta < -8) {
                setScrollVisible(true);
            }

            lastScrollYRef.current = currentY;
        };

        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, [hiddenByEnv, dismissed]);

    if (hiddenByEnv || dismissed) return null;

    const positionCls = hasBottomNav
        ? 'bottom-[92px] left-3 right-20 sm:right-auto md:bottom-5 md:left-5'
        : 'bottom-4 left-3 right-3 sm:left-auto sm:right-5 sm:w-auto';

    return (
        <div
            className={`fixed ${positionCls} z-[45] transition-all duration-300 ease-out ${
                scrollVisible
                    ? 'opacity-100 translate-y-0 pointer-events-auto'
                    : 'opacity-0 translate-y-6 pointer-events-none'
            }`}
        >
            <div className="flex items-center gap-2.5 bg-white/95 dark:bg-dark-800/95 backdrop-blur-md border border-orange-200 dark:border-orange-800/70 rounded-2xl shadow-[0_10px_28px_rgba(15,23,42,0.16)] p-2 pr-2.5">
                <a
                    href="/dashbite.apk"
                    download="DashBite.apk"
                    className="flex items-center gap-2.5 flex-1 min-w-0 group"
                >
                    <img
                        src="/icon-192.png"
                        alt="DashBite App"
                        className="w-10 h-10 rounded-xl object-cover border border-orange-100 dark:border-dark-700 bg-white flex-shrink-0 shadow-sm"
                    />
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-gray-900 dark:text-neutral-100 truncate">
                            DashBite Android App
                        </p>
                        <p className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 group-hover:underline truncate">
                            Click here to download app
                        </p>
                    </div>
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-sm group-hover:scale-105 transition flex-shrink-0">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3" />
                        </svg>
                    </span>
                </a>
                <button
                    type="button"
                    onClick={() => setDismissed(true)}
                    aria-label="Hide download app banner"
                    className="w-6 h-6 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-neutral-200 hover:bg-gray-100 dark:hover:bg-dark-700 flex items-center justify-center flex-shrink-0 transition"
                >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>
        </div>
    );
}
