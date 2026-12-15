import { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

export default function Profile({ restaurant = {} }) {
    const { auth = {}, errors = {} } = usePage().props;

    const [theme, setTheme] = useState(() => auth?.user?.theme || 'light');
    const [showLogout, setShowLogout] = useState(false);

    useEffect(() => {
        if (auth?.user?.theme) {
            setTheme(auth.user.theme);
        }
    }, [auth?.user?.theme]);

    const [name, setName] = useState(restaurant.name || '');
    const [badge, setBadge] = useState(restaurant.badge || '');
    const [address, setAddress] = useState(restaurant.address || '');
    const [latitude, setLatitude] = useState(restaurant.latitude ?? 0);
    const [longitude, setLongitude] = useState(restaurant.longitude ?? 0);
    const [prepTime, setPrepTime] = useState(restaurant.prep_time_minutes ?? 20);
    const [locating, setLocating] = useState(false);
    const [saving, setSaving] = useState(false);

    const toggleDark = () => {
        const next = theme === 'dark' ? 'light' : 'dark';
        setTheme(next);
        localStorage.setItem('theme', next);
        if (next === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
        router.post(
            '/user/theme',
            { theme: next },
            {
                preserveScroll: true,
                preserveState: true,
            }
        );
    };

    const uploadImage = (file, url, fieldName) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            alert('File is too large. Max 5MB.');
            return;
        }
        const fd = new FormData();
        fd.append(fieldName, file);
        router.post(url, fd, { forceFormData: true, preserveScroll: true });
    };

    const removeCover = () => {
        if (confirm('Remove cover image?')) {
            router.delete('/restaurant/profile/cover', { preserveScroll: true });
        }
    };

    const removeProfileImage = () => {
        if (confirm('Remove profile image?')) {
            router.delete('/restaurant/profile/image', { preserveScroll: true });
        }
    };

    const toggleOpen = () => {
        router.post('/restaurant/toggle-open', {}, { preserveScroll: true });
    };

    const useCurrentLocation = () => {
        if (!navigator.geolocation) {
            alert('Geolocation is not supported by your browser.');
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const lat = pos.coords.latitude;
                const lng = pos.coords.longitude;
                setLatitude(lat);
                setLongitude(lng);
                try {
                    const res = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
                        { headers: { 'Accept-Language': 'en' } }
                    );
                    const data = await res.json();
                    if (data?.display_name) setAddress(data.display_name);
                } catch {
                    // keep address
                } finally {
                    setLocating(false);
                }
            },
            () => {
                alert('Unable to retrieve location.');
                setLocating(false);
            }
        );
    };

    const submitDetails = (e) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        router.patch(
            '/restaurant/profile',
            {
                name,
                badge: badge || null,
                address,
                latitude,
                longitude,
                prep_time_minutes: prepTime,
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
            }
        );
    };

    const logout = () => {
        localStorage.removeItem('theme');
        document.documentElement.classList.remove('dark');
        router.post('/logout');
    };

    const badgePreviewText = badge || restaurant.cuisine || 'BADGE';

    return (
        <AppLayout title="Restaurant Profile">
            <div className="max-w-3xl mx-auto space-y-5">
                {/* HEADER */}
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-semibold text-neutral-900 dark:text-white">
                            Restaurant Profile
                        </h1>
                        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                            Manage your restaurant details and images
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={toggleDark}
                            className="p-2 rounded-full text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#262626]"
                            title="Toggle dark mode"
                        >
                            {theme === 'dark' ? (
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                                </svg>
                            ) : (
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                                </svg>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowLogout(true)}
                            className="text-sm text-orange-600 border border-orange-200 dark:border-orange-800 px-4 py-2 rounded-lg font-medium hover:bg-orange-50 dark:hover:bg-orange-950/30"
                        >
                            Logout
                        </button>
                    </div>
                </div>

                {/* PREVIEW BANNER */}
                <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden">
                    <div className="relative h-40 bg-gradient-to-br from-orange-500 to-orange-600">
                        {restaurant.cover_image_url && (
                            <img
                                src={restaurant.cover_image_url}
                                alt="Cover"
                                className="absolute inset-0 w-full h-full object-cover"
                            />
                        )}
                        <div className="absolute inset-0 bg-black/0 hover:bg-black/30 transition flex items-center justify-center group">
                            <label className="cursor-pointer opacity-0 group-hover:opacity-100 transition">
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) =>
                                        uploadImage(e.target.files[0], '/restaurant/profile/cover', 'cover')
                                    }
                                    className="hidden"
                                />
                                <span className="bg-white/95 text-neutral-900 px-5 py-2.5 rounded-full font-semibold text-sm shadow-lg">
                                    {restaurant.cover_image_url ? 'Change Cover' : 'Upload Cover'}
                                </span>
                            </label>
                        </div>
                        {restaurant.cover_image_url && (
                            <button
                                type="button"
                                onClick={removeCover}
                                className="absolute top-3 right-3 z-20 bg-white/95 text-red-600 px-3 py-1.5 rounded-full font-semibold text-xs shadow-md"
                            >
                                Remove
                            </button>
                        )}
                    </div>

                    <div className="relative z-10 px-6 -mt-12 pb-6">
                        <div className="flex items-end gap-4">
                            <div className="relative group flex-shrink-0">
                                <label className="cursor-pointer block">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) =>
                                            uploadImage(
                                                e.target.files[0],
                                                '/restaurant/profile/image',
                                                'profile_image'
                                            )
                                        }
                                        className="hidden"
                                    />
                                    {restaurant.profile_image_url ? (
                                        <img
                                            src={restaurant.profile_image_url}
                                            alt={restaurant.name}
                                            className="w-24 h-24 rounded-2xl object-cover border-4 border-white dark:border-[#141414] shadow-lg"
                                        />
                                    ) : (
                                        <div className="w-24 h-24 rounded-2xl bg-white dark:bg-[#141414] border-4 border-white dark:border-[#141414] shadow-lg flex items-center justify-center text-orange-500">
                                            <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                                            </svg>
                                        </div>
                                    )}
                                </label>
                                {restaurant.profile_image_url && (
                                    <button
                                        type="button"
                                        onClick={removeProfileImage}
                                        className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-red-600 text-white text-xs flex items-center justify-center shadow-md"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                            <div className="flex-1 pb-1">
                                <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                                    {restaurant.name}
                                </h2>
                                <p className="text-xs text-neutral-400 mt-1">Hover/tap image to upload new photo</p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 mt-4 text-sm text-neutral-500 dark:text-neutral-400">
                            <span className="inline-flex items-center gap-1.5">
                                <svg className="w-4 h-4 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>{restaurant.address}</span>
                            </span>
                            {restaurant.display_badge && (
                                <span className="text-xs px-2.5 py-1 rounded-full bg-orange-500 text-white font-bold uppercase">
                                    {restaurant.display_badge}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* RESTAURANT STATUS */}
                <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-6 space-y-3">
                    <h2 className="font-bold text-neutral-900 dark:text-white">Restaurant Status</h2>
                    <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-neutral-50 dark:bg-[#0a0a0a] border border-neutral-200 dark:border-[#262626]">
                        <div>
                            <p className="font-bold text-sm text-neutral-900 dark:text-white">
                                {restaurant.is_open ? '● Open Now' : '○ Closed Now'}
                            </p>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                {restaurant.is_open
                                    ? 'You are accepting orders from customers.'
                                    : 'You are not accepting orders right now.'}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={toggleOpen}
                            className={`px-5 py-2.5 rounded-xl font-semibold text-sm text-white transition ${
                                restaurant.is_open ? 'bg-neutral-800 dark:bg-neutral-700 hover:bg-neutral-700' : 'bg-orange-500 hover:bg-orange-600'
                            }`}
                        >
                            {restaurant.is_open ? 'Close Restaurant' : 'Open Restaurant'}
                        </button>
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                        {restaurant.has_schedule
                            ? 'This is a manual override. Manage automatic hours in '
                            : 'No schedule set. '}
                        <Link href="/restaurant/hours" className="text-orange-500 underline font-semibold">
                            Operating Hours
                        </Link>
                        .
                    </p>
                </div>

                {/* DETAILS FORM */}
                <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-6">
                    <h2 className="font-bold text-neutral-900 dark:text-white mb-4">Restaurant Details</h2>
                    <form onSubmit={submitDetails} className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">Restaurant Name</label>
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                required
                                className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white rounded-xl px-3 py-2.5 text-sm"
                            />
                            {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">Badge (optional)</label>
                            <input
                                type="text"
                                maxLength={50}
                                value={badge}
                                onChange={(e) => setBadge(e.target.value)}
                                placeholder="e.g. Best Seller, New, Fast Delivery"
                                className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 rounded-xl px-3 py-2.5 text-sm"
                            />
                            <div className="mt-2 flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                                <span>Preview:</span>
                                <span className="text-[10px] bg-orange-500 text-white px-2 py-0.5 rounded-full font-bold uppercase">
                                    {badgePreviewText}
                                </span>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">Address</label>
                            <input
                                type="text"
                                value={address}
                                onChange={(e) => setAddress(e.target.value)}
                                required
                                className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white rounded-xl px-3 py-2.5 text-sm"
                            />
                            <button
                                type="button"
                                onClick={useCurrentLocation}
                                disabled={locating}
                                className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-orange-500 font-semibold hover:underline"
                            >
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                                <span>{locating ? 'Getting location...' : 'Update pin using current location'}</span>
                            </button>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                                Preparation Time (minutes)
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={120}
                                value={prepTime}
                                onChange={(e) => setPrepTime(e.target.value)}
                                className="w-full border border-neutral-300 dark:border-[#262626] dark:bg-[#0a0a0a] text-neutral-900 dark:text-white rounded-xl px-3 py-2.5 text-sm"
                            />
                        </div>

                        <div className="flex gap-2 pt-2">
                            <button
                                type="submit"
                                disabled={saving}
                                className="bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-2.5 rounded-xl font-semibold text-sm shadow-md disabled:opacity-50"
                            >
                                {saving ? 'Saving...' : '✓ Save Changes'}
                            </button>
                            <Link
                                href="/restaurant/dashboard"
                                className="border border-neutral-300 dark:border-[#262626] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#262626] px-6 py-2.5 rounded-xl font-semibold text-sm transition"
                            >
                                Cancel
                            </Link>
                        </div>
                    </form>
                </div>

                {/* LOGOUT MODAL */}
                {showLogout && (
                    <div
                        className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
                        onClick={() => setShowLogout(false)}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-[#141414] rounded-2xl shadow-xl max-w-sm w-full p-6 text-center border border-neutral-200 dark:border-[#262626]"
                        >
                            <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">Logout?</h3>
                            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1 mb-6">
                                Are you sure you want to logout?
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowLogout(false)}
                                    className="flex-1 border border-neutral-300 dark:border-[#262626] text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#262626] py-2.5 rounded-xl text-sm font-semibold transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={logout}
                                    className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Yes, Logout
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
