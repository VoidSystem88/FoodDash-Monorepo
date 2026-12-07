import { Link } from '@inertiajs/react';

export function BackPillLink({ href, label = 'Back', onLight = false }) {
    return (
        <Link
            href={href}
            className={`inline-flex items-center gap-2 text-sm font-semibold transition group ${
                onLight
                    ? 'text-white/95 hover:text-white'
                    : 'text-gray-700 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-orange-400'
            }`}
        >
            <span
                className={`w-8 h-8 flex-shrink-0 aspect-square rounded-full flex items-center justify-center shadow-sm transition ${
                    onLight
                        ? 'bg-white/20 backdrop-blur border border-white/30 group-hover:bg-white/30'
                        : 'bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 group-hover:border-orange-300 group-hover:text-orange-600'
                }`}
            >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
            </span>
            {label && <span>{label}</span>}
        </Link>
    );
}

export function ForwardPill() {
    return (
        <span className="w-8 h-8 flex-shrink-0 aspect-square rounded-full bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 shadow-sm flex items-center justify-center text-gray-500 dark:text-neutral-400 group-hover:border-orange-300 group-hover:text-orange-600 group-hover:translate-x-0.5 transition">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
        </span>
    );
}
