import { useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

export default function Index({ user }) {
    const [theme, setTheme] = useState(user.theme || 'system');    const [showPassword, setShowPassword] = useState(false);

    const profileForm = useForm({
        name: user.name || '',
        phone: user.phone || '',
        gender: user.gender || '',
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const deleteForm = useForm({
        password: '',
        confirm_delete: false,
    });

        const applyTheme = (mode) => {
        setTheme(mode);
        
        // 1. Apply agad sa UI
        if (
            mode === 'dark' ||
            (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
        ) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }

        // 2. I-save sa Database (hindi na sa localStorage)
        fetch('/user/theme', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]').content
            },
            body: JSON.stringify({ theme: mode })
        }).catch(() => {});
    };

    const submitProfile = (e) => {
        e.preventDefault();
        profileForm.patch('/settings/profile', { preserveScroll: true });
    };

    const submitPassword = (e) => {
        e.preventDefault();
        passwordForm.patch('/settings/password', {
            preserveScroll: true,
            onSuccess: () => {
                passwordForm.reset();
                setShowPassword(false);
            },
        });
    };

    const submitDelete = (e) => {
        e.preventDefault();
        deleteForm.delete('/settings/account');
    };

    return (
        <AppLayout title="Settings">
            <div className="max-w-2xl mx-auto space-y-5">
                <div className="flex items-center gap-3">
                    <Link
                        href="/profile"
                        aria-label="Back to Profile"
                        className="w-9 h-9 rounded-full bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 shadow-sm flex items-center justify-center text-gray-600 dark:text-neutral-300 hover:text-orange-600 hover:border-orange-300 transition flex-shrink-0"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                        </svg>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-semibold text-gray-900 dark:text-neutral-100">
                            Advanced Settings
                        </h1>
                        <p className="text-sm text-gray-500 dark:text-neutral-400">Manage your account settings</p>
                    </div>
                </div>

                {/* THEME */}
                <div className="bg-white dark:bg-dark-800 rounded-xl border border-gray-200 dark:border-dark-700 p-6">
                    <h2 className="font-semibold text-gray-900 dark:text-neutral-100 mb-3">Appearance</h2>
                    <div className="grid grid-cols-3 gap-2">
                        {['light', 'dark', 'system'].map((m) => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => applyTheme(m)}
                                className={`py-2.5 rounded-xl border-2 text-xs font-bold capitalize transition ${
                                    theme === m
                                        ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/30 text-orange-600'
                                        : 'border-gray-200 dark:border-dark-600 text-gray-600 dark:text-neutral-300'
                                }`}
                            >
                                {m}
                            </button>
                        ))}
                    </div>
                </div>

                {/* PERSONAL INFO */}
                <div className="bg-white dark:bg-dark-800 rounded-xl border border-gray-200 dark:border-dark-700 p-6">
                    <h2 className="font-semibold text-gray-900 dark:text-neutral-100 mb-4">Personal Information</h2>
                    <form onSubmit={submitProfile} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-neutral-300 mb-1">
                                Name
                            </label>
                            <input
                                type="text"
                                value={profileForm.data.name}
                                onChange={(e) => profileForm.setData('name', e.target.value)}
                                required
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-3 py-2 text-sm"
                            />
                            {profileForm.errors.name && (
                                <p className="text-xs text-red-500 mt-1">{profileForm.errors.name}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-neutral-300 mb-1">
                                Email
                            </label>
                            <input
                                type="email"
                                value={user.email}
                                disabled
                                className="w-full border border-gray-300 dark:border-dark-600 rounded-lg px-3 py-2 text-sm bg-gray-100 dark:bg-dark-850 text-gray-500 cursor-not-allowed"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-neutral-300 mb-1">
                                Phone
                            </label>
                            <input
                                type="text"
                                value={profileForm.data.phone}
                                onChange={(e) => profileForm.setData('phone', e.target.value)}
                                placeholder="09171234567"
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-lg px-3 py-2 text-sm"
                            />
                        </div>

                        {user.role === 'customer' && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-neutral-300 mb-1">
                                    Gender
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    {['male', 'female'].map((g) => (
                                        <button
                                            key={g}
                                            type="button"
                                            onClick={() => profileForm.setData('gender', g)}
                                            className={`py-2.5 rounded-xl border-2 text-sm font-semibold capitalize ${
                                                profileForm.data.gender === g
                                                    ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/30 text-orange-600'
                                                    : 'border-gray-200 dark:border-dark-600 text-gray-600 dark:text-neutral-300'
                                            }`}
                                        >
                                            {g}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={profileForm.processing}
                            className="bg-orange-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-orange-700 disabled:opacity-60"
                        >
                            {profileForm.processing ? 'Saving...' : 'Save Changes'}
                        </button>
                    </form>
                </div>

                {/* CHANGE PASSWORD */}
                <div className="bg-white dark:bg-dark-800 rounded-xl border border-gray-200 dark:border-dark-700 p-6">
                    <div className="flex justify-between items-center mb-3">
                        <h2 className="font-semibold text-gray-900 dark:text-neutral-100">Change Password</h2>
                        <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            className="text-sm text-orange-600 hover:underline font-medium"
                        >
                            {showPassword ? 'Cancel' : 'Change'}
                        </button>
                    </div>

                    {showPassword && (
                        <form onSubmit={submitPassword} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium mb-1">Current Password</label>
                                <input
                                    type="password"
                                    value={passwordForm.data.current_password}
                                    onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                    required
                                    className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-lg px-3 py-2 text-sm"
                                />
                                {passwordForm.errors.current_password && (
                                    <p className="text-xs text-red-500 mt-1">{passwordForm.errors.current_password}</p>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">New Password</label>
                                <input
                                    type="password"
                                    value={passwordForm.data.password}
                                    onChange={(e) => passwordForm.setData('password', e.target.value)}
                                    required
                                    minLength={8}
                                    className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-lg px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium mb-1">Confirm New Password</label>
                                <input
                                    type="password"
                                    value={passwordForm.data.password_confirmation}
                                    onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                    required
                                    className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-lg px-3 py-2 text-sm"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={passwordForm.processing}
                                className="bg-orange-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-orange-700"
                            >
                                Update Password
                            </button>
                        </form>
                    )}
                </div>

                {/* DELETE ACCOUNT (CUSTOMER ONLY) */}
                {user.role === 'customer' && (
                    <div className="bg-white dark:bg-dark-800 rounded-xl border border-red-200 dark:border-red-900/50 p-6">
                        <h2 className="font-semibold text-red-600 mb-2">Delete Account</h2>
                        <p className="text-xs text-gray-500 mb-4">
                            Permanently delete your account. You cannot delete while you have active orders.
                        </p>
                        <form onSubmit={submitDelete} className="space-y-3">
                            <input
                                type="password"
                                value={deleteForm.data.password}
                                onChange={(e) => deleteForm.setData('password', e.target.value)}
                                required
                                placeholder="Enter your password to confirm"
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-lg px-3 py-2 text-sm"
                            />
                            {deleteForm.errors.password && (
                                <p className="text-xs text-red-500">{deleteForm.errors.password}</p>
                            )}
                            <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-neutral-300">
                                <input
                                    type="checkbox"
                                    checked={deleteForm.data.confirm_delete}
                                    onChange={(e) => deleteForm.setData('confirm_delete', e.target.checked)}
                                    required
                                />
                                I understand this action is permanent.
                            </label>
                            <button
                                type="submit"
                                disabled={deleteForm.processing}
                                className="bg-red-600 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-red-700"
                            >
                                Delete Account
                            </button>
                        </form>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
