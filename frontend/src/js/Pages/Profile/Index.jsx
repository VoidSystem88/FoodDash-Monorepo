import { useEffect, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { ForwardPill } from '../../Components/NavArrow';

export default function Index({ user, stats }) {
    const [showLogout, setShowLogout] = useState(false);
    const [closingLogout, setClosingLogout] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    const openLogoutModal = () => {
        setClosingLogout(false);
        setShowLogout(true);
    };

    const closeLogoutModal = () => {
        if (loggingOut || closingLogout) return;
        setClosingLogout(true);
        setTimeout(() => {
            setShowLogout(false);
            setClosingLogout(false);
        }, 180);
    };

    useEffect(() => {
        if (!showLogout) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') closeLogoutModal();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [showLogout, loggingOut, closingLogout]);

    const confirmLogout = () => {
        if (loggingOut) return;
        setLoggingOut(true);
        localStorage.removeItem('theme');
        document.documentElement.classList.remove('dark');
        router.post(
            '/logout',
            {},
            {
                onFinish: () => setLoggingOut(false),
            }
        );
    };

    return (
        <AppLayout title="Profile">
            <div className="max-w-2xl mx-auto space-y-5">
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-6 flex items-center gap-5">
                    <div className="relative flex-shrink-0">
                        {user.avatar_url ? (
                            <img
                                src={user.avatar_url}
                                alt={user.name}
                                className="w-20 h-20 aspect-square flex-shrink-0 rounded-full object-cover border-2 border-orange-500"
                            />
                        ) : (
                            <div
                                className={`w-20 h-20 aspect-square flex-shrink-0 rounded-full ${user.avatar_color} flex items-center justify-center text-white text-2xl font-bold`}
                            >
                                {user.initials}
                            </div>
                        )}
                    </div>

                    <div className="flex-1 min-w-0">
                        <h1 className="text-xl font-bold text-gray-900 dark:text-neutral-100 truncate">
                            {user.name}
                        </h1>
                        <p className="text-sm text-gray-500 dark:text-neutral-400 truncate">{user.email}</p>
                        <div className="flex items-center gap-2 mt-2">
                            <span className="text-xs uppercase font-bold px-2.5 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300">
                                {user.role}
                            </span>
                            {user.created_at_human && (
                                <span className="text-xs text-gray-400">Member since {user.created_at_human}</span>
                            )}
                        </div>
                    </div>
                </div>

                {stats && user.role === 'customer' && (
                    <div className="grid grid-cols-3 gap-3">
                        <div className="bg-white dark:bg-dark-800 rounded-xl border border-gray-200 dark:border-dark-700 p-4 text-center">
                            <p className="text-xs text-gray-500">Orders</p>
                            <p className="text-xl font-bold text-gray-900 dark:text-neutral-100 mt-1">
                                {stats.total_orders ?? 0}
                            </p>
                        </div>
                        <div className="bg-white dark:bg-dark-800 rounded-xl border border-gray-200 dark:border-dark-700 p-4 text-center">
                            <p className="text-xs text-gray-500">Delivered</p>
                            <p className="text-xl font-bold text-green-600 mt-1">
                                {stats.delivered_orders ?? 0}
                            </p>
                        </div>
                        <div className="bg-white dark:bg-dark-800 rounded-xl border border-gray-200 dark:border-dark-700 p-4 text-center">
                            <p className="text-xs text-gray-500">Total Spent</p>
                            <p className="text-xl font-bold text-orange-600 mt-1">
                                ₱{Number(stats.total_spent || 0).toFixed(0)}
                            </p>
                        </div>
                    </div>
                )}

                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 divide-y divide-gray-100 dark:divide-dark-700 overflow-hidden">
                    <Link
                        href="/profile/avatar"
                        className="group flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-dark-850 transition"
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <span className="w-9 h-9 flex-shrink-0 aspect-square rounded-full bg-orange-50 dark:bg-orange-950/30 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                            </span>
                            <span className="text-sm font-medium text-gray-900 dark:text-neutral-100">
                                Change Profile Picture
                            </span>
                        </div>
                        <ForwardPill />
                    </Link>

                    <Link
                        href="/settings"
                        className="group flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-dark-850 transition"
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <span className="w-9 h-9 flex-shrink-0 aspect-square rounded-full bg-gray-100 dark:bg-dark-850 text-gray-600 dark:text-neutral-300 flex items-center justify-center">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                            </span>
                            <span className="text-sm font-medium text-gray-900 dark:text-neutral-100">
                                Account & Theme Settings
                            </span>
                        </div>
                        <ForwardPill />
                    </Link>

                    <Link
                        href="/notifications"
                        className="group flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-dark-850 transition"
                    >
                        <div className="flex items-center gap-3 min-w-0">
                            <span className="w-9 h-9 flex-shrink-0 aspect-square rounded-full bg-gray-100 dark:bg-dark-850 text-gray-600 dark:text-neutral-300 flex items-center justify-center">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                </svg>
                            </span>
                            <span className="text-sm font-medium text-gray-900 dark:text-neutral-100">
                                Notifications
                            </span>
                        </div>
                        <ForwardPill />
                    </Link>

                    <button
                        type="button"
                        onClick={openLogoutModal}
                        className="w-full flex items-center gap-3 p-4 text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                    >
                        <span className="w-9 h-9 flex-shrink-0 aspect-square rounded-full bg-red-50 dark:bg-red-950/30 text-red-600 flex items-center justify-center">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                        </span>
                        <span>Log Out</span>
                    </button>
                </div>
            </div>

            {showLogout && (
                <div
                    className={`fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 ${
                        closingLogout ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
                    }`}
                    onClick={closeLogoutModal}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="logout-modal-title"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 rounded-2xl shadow-2xl max-w-sm w-full p-6 text-center ${
                            closingLogout ? 'animate-modal-card-out' : 'animate-modal-card-in'
                        }`}
                    >
                        <div className="mx-auto w-14 h-14 rounded-full bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 ring-8 ring-red-50/70 dark:ring-red-950/20 flex items-center justify-center mb-4 animate-logout-icon">
                            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                                />
                            </svg>
                        </div>

                        <h3 id="logout-modal-title" className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                            Log out of {user.name.split(' ')[0]}&apos;s account?
                        </h3>
                        <p className="text-sm text-gray-500 dark:text-neutral-400 mt-1.5 mb-6">
                            Are you sure you want to log out? You can sign back in anytime.
                        </p>

                        <div className="flex gap-2.5">
                            <button
                                type="button"
                                disabled={loggingOut}
                                onClick={closeLogoutModal}
                                className="flex-1 border border-gray-300 dark:border-dark-600 text-gray-700 dark:text-neutral-200 hover:bg-gray-50 dark:hover:bg-dark-700 py-2.5 rounded-xl text-sm font-semibold active:scale-95 transition disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={loggingOut}
                                onClick={confirmLogout}
                                className="flex-1 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white py-2.5 rounded-xl text-sm font-semibold shadow-lg shadow-red-500/25 active:scale-95 transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
                            >
                                {loggingOut ? (
                                    <>
                                        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                                        <span>Logging out...</span>
                                    </>
                                ) : (
                                    <span>Yes, Log Out</span>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
