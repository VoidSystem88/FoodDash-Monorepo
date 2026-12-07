import { Link } from '@inertiajs/react';

export default function Pagination({ links = [] }) {
    if (!links || links.length <= 3) return null;

    return (
        <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4">
            {links.map((link, idx) => {
                const label = link.label
                    .replace('&laquo;', '«')
                    .replace('&raquo;', '»');

                if (!link.url) {
                    return (
                        <span
                            key={idx}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium text-neutral-400 dark:text-neutral-600 border border-neutral-200 dark:border-dark-700 cursor-not-allowed"
                        >
                            {label}
                        </span>
                    );
                }

                return (
                    <Link
                        key={idx}
                        href={link.url}
                        preserveScroll
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition border ${
                            link.active
                                ? 'bg-orange-500 text-white border-orange-500 shadow-sm'
                                : 'bg-white dark:bg-dark-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-dark-700 hover:border-orange-400'
                        }`}
                    >
                        {label}
                    </Link>
                );
            })}
        </div>
    );
}
