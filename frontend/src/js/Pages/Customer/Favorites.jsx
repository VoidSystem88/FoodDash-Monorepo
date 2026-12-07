import { useState } from 'react';
import { Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

const FAV_VIEW_KEY = 'fooddash_favorites_view';

const HeartIcon = () => (
    <svg className="w-5 h-5 text-red-500 fill-red-500" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
        />
    </svg>
);

export default function Favorites({ favorites = [], favoriteFoods = [] }) {
    const [restaurants, setRestaurants] = useState(favorites);
    const [foods, setFoods] = useState(favoriteFoods);
    const [viewMode, setViewMode] = useState(() => {
        const saved = localStorage.getItem(FAV_VIEW_KEY);
        return saved === 'list' || saved === 'grid' ? saved : 'grid';
    });

    const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';

    const changeViewMode = (mode) => {
        setViewMode(mode);
        try {
            localStorage.setItem(FAV_VIEW_KEY, mode);
        } catch {
            // ignore
        }
    };

    const removeRestaurant = async (e, id) => {
        e.preventDefault();
        e.stopPropagation();
        setRestaurants((prev) => prev.filter((r) => r.id !== id));
        await fetch(`/favorites/${id}/toggle`, {
            method: 'POST',
            headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
        });
    };

    const removeFood = async (e, id) => {
        e.preventDefault();
        e.stopPropagation();
        setFoods((prev) => prev.filter((f) => f.id !== id));
        await fetch(`/favorites/food/${id}/toggle`, {
            method: 'POST',
            headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
        });
    };

    return (
        <AppLayout title="Favorites">
            <div className="max-w-5xl mx-auto space-y-6">
                {/* HEADER + VIEW TOGGLE */}
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-4 sm:p-5 flex items-center justify-between flex-wrap gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-neutral-100">Favorites</h1>
                        <p className="text-sm text-gray-500 dark:text-neutral-400 mt-0.5">
                            Your saved restaurants and menu items
                        </p>
                    </div>

                    <div className="inline-flex items-center bg-neutral-200 dark:bg-dark-700 rounded-lg p-1 border border-neutral-200 dark:border-dark-600 shrink-0">
                        <button
                            type="button"
                            onClick={() => changeViewMode('grid')}
                            title="Card view"
                            className={`w-8 h-8 rounded-md transition flex items-center justify-center ${
                                viewMode === 'grid'
                                    ? 'bg-gradient-to-r from-orange-500 to-orange-600 shadow-sm text-white'
                                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                            }`}
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
                                />
                            </svg>
                        </button>
                        <button
                            type="button"
                            onClick={() => changeViewMode('list')}
                            title="List view"
                            className={`w-8 h-8 rounded-md transition flex items-center justify-center ${
                                viewMode === 'list'
                                    ? 'bg-gradient-to-r from-orange-500 to-orange-600 shadow-sm text-white'
                                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                            }`}
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* FAVORITE RESTAURANTS */}
                <section className="space-y-4">
                    <h2 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                        Favorite Restaurants ({restaurants.length})
                    </h2>
                    {restaurants.length === 0 ? (
                        <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-8 text-center">
                            <p className="text-sm text-gray-500 dark:text-neutral-400 mb-3">
                                No favorite restaurants yet.
                            </p>
                            <Link
                                href="/restaurants"
                                className="inline-flex bg-orange-600 text-white px-5 py-2 rounded-xl text-sm font-semibold hover:bg-orange-700 transition"
                            >
                                Browse Restaurants
                            </Link>
                        </div>
                    ) : viewMode === 'grid' ? (
                        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                            {restaurants.map((r) => (
                                <Link
                                    key={r.id}
                                    href={`/restaurants/${r.id}`}
                                    className="relative isolate bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 overflow-hidden hover:shadow-lg transition group flex flex-col"
                                >
                                    <div className="relative h-36 sm:h-40 bg-gray-100 dark:bg-dark-850">
                                        <img
                                            src={r.cover_image_url || '/images/noimg.png'}
                                            alt={r.name}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                        <button
                                            type="button"
                                            onClick={(e) => removeRestaurant(e, r.id)}
                                            className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/95 dark:bg-dark-800/95 flex items-center justify-center shadow hover:scale-110 transition"
                                            title="Remove from favorites"
                                            aria-label="Remove from favorites"
                                        >
                                            <HeartIcon />
                                        </button>
                                    </div>
                                    <div className="p-3.5 sm:p-4">
                                        <h3 className="font-bold text-gray-900 dark:text-neutral-100 group-hover:text-orange-600 truncate">
                                            {r.name}
                                        </h3>
                                        <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1 truncate">
                                            {r.address}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {restaurants.map((r) => (
                                <Link
                                    key={r.id}
                                    href={`/restaurants/${r.id}`}
                                    className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-3 flex items-center gap-3.5 hover:shadow-md transition group"
                                >
                                    <img
                                        src={r.cover_image_url || '/images/noimg.png'}
                                        alt={r.name}
                                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover flex-shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-bold text-gray-900 dark:text-neutral-100 group-hover:text-orange-600 truncate">
                                            {r.name}
                                        </h3>
                                        <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1 truncate">
                                            {r.address}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => removeRestaurant(e, r.id)}
                                        className="w-9 h-9 rounded-full bg-gray-50 dark:bg-dark-850 flex items-center justify-center hover:scale-110 transition flex-shrink-0"
                                        title="Remove from favorites"
                                        aria-label="Remove from favorites"
                                    >
                                        <HeartIcon />
                                    </button>
                                </Link>
                            ))}
                        </div>
                    )}
                </section>

                {/* FAVORITE FOODS */}
                <section className="space-y-4">
                    <h2 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                        Favorite Foods ({foods.length})
                    </h2>
                    {foods.length === 0 ? (
                        <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-8 text-center">
                            <p className="text-sm text-gray-500 dark:text-neutral-400">No favorite foods saved yet.</p>
                        </div>
                    ) : viewMode === 'grid' ? (
                        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                            {foods.map((f) => (
                                <Link
                                    key={f.id}
                                    href={`/restaurants/${f.restaurant_id}?quick_add=${f.id}&auto_open=1`}
                                    className="relative isolate bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 overflow-hidden hover:shadow-lg transition group flex flex-col"
                                >
                                    <div className="relative h-36 sm:h-40 bg-gray-100 dark:bg-dark-850">
                                        <img
                                            src={f.image_url || '/images/noimg.png'}
                                            alt={f.name}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />
                                        <button
                                            type="button"
                                            onClick={(e) => removeFood(e, f.id)}
                                            className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-white/95 dark:bg-dark-800/95 flex items-center justify-center shadow hover:scale-110 transition"
                                            title="Remove from favorites"
                                            aria-label="Remove from favorites"
                                        >
                                            <HeartIcon />
                                        </button>
                                    </div>
                                    <div className="p-3.5 flex-1 flex flex-col">
                                        <p className="font-bold text-sm text-gray-900 dark:text-neutral-100 truncate group-hover:text-orange-600">
                                            {f.name}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-neutral-400 truncate mt-0.5">
                                            {f.restaurant_name}
                                        </p>
                                        <p className="text-sm font-bold text-orange-600 mt-auto pt-2">
                                            ₱{Number(f.price).toFixed(2)}
                                        </p>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {foods.map((f) => (
                                <Link
                                    key={f.id}
                                    href={`/restaurants/${f.restaurant_id}?quick_add=${f.id}&auto_open=1`}
                                    className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-3 flex items-center gap-3.5 hover:shadow-md transition group"
                                >
                                    <img
                                        src={f.image_url || '/images/noimg.png'}
                                        alt={f.name}
                                        className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-sm text-gray-900 dark:text-neutral-100 truncate group-hover:text-orange-600">
                                            {f.name}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-neutral-400 truncate">
                                            {f.restaurant_name}
                                        </p>
                                        <p className="text-xs font-bold text-orange-600 mt-1">
                                            ₱{Number(f.price).toFixed(2)}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => removeFood(e, f.id)}
                                        className="w-9 h-9 rounded-full bg-gray-50 dark:bg-dark-850 flex items-center justify-center hover:scale-110 transition flex-shrink-0"
                                        title="Remove from favorites"
                                        aria-label="Remove from favorites"
                                    >
                                        <HeartIcon />
                                    </button>
                                </Link>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </AppLayout>
    );
}
