import { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

const VIEW_KEY = 'fooddash_restaurants_view';

export default function Restaurants({ restaurants = [], cuisines = [], filters = {} }) {
    const { auth = {} } = usePage().props;
    const isCustomer = auth?.user?.role === 'customer';

    const [search, setSearch] = useState(filters.search || '');
    const [viewMode, setViewMode] = useState(() => {
        const saved = localStorage.getItem(VIEW_KEY);
        return saved === 'list' || saved === 'grid' ? saved : 'grid';
    });
    const [recommended, setRecommended] = useState([]);
    const [loadingRec, setLoadingRec] = useState(true);
    const [favMap, setFavMap] = useState(() => {
        const m = {};
        restaurants.forEach((r) => {
            m[r.id] = !!r.is_favorited;
        });
        return m;
    });

    const scrollerRef = useRef(null);
    const pausedRef = useRef(false);
    const draggingRef = useRef(false);
    const rafRef = useRef(null);

    const changeViewMode = (mode) => {
        setViewMode(mode);
        try {
            localStorage.setItem(VIEW_KEY, mode);
        } catch {
            // ignore
        }
    };

    useEffect(() => {
        const m = {};
        restaurants.forEach((r) => {
            m[r.id] = !!r.is_favorited;
        });
        setFavMap(m);
    }, [restaurants]);

    useEffect(() => {
        let active = true;
        const fetchRec = () => {
            fetch('/random-menu-items', { headers: { Accept: 'application/json' } })
                .then((r) => r.json())
                .then((d) => {
                    if (!active) return;
                    const items = d.items || [];
                    setRecommended(items.length > 0 ? [...items, ...items] : []);
                    if (scrollerRef.current) {
                        scrollerRef.current.scrollLeft = 0;
                    }
                })
                .catch(() => {})
                .finally(() => {
                    if (active) setLoadingRec(false);
                });
        };

        fetchRec();
        const interval = setInterval(fetchRec, 30000);
        return () => {
            active = false;
            clearInterval(interval);
        };
    }, []);

    useEffect(() => {
        if (recommended.length === 0) return;

        const animate = () => {
            const el = scrollerRef.current;
            if (el && !pausedRef.current && !draggingRef.current && el.scrollWidth > el.clientWidth) {
                const halfWidth = el.scrollWidth / 2;
                el.scrollLeft += 0.5;
                if (el.scrollLeft >= halfWidth) {
                    el.scrollLeft -= halfWidth;
                }
            }
            rafRef.current = requestAnimationFrame(animate);
        };

        rafRef.current = requestAnimationFrame(animate);
        return () => {
            if (rafRef.current) cancelAnimationFrame(rafRef.current);
        };
    }, [recommended]);

    const applyFilter = (nextSearch, nextCuisine) => {
        const params = {};
        if (nextSearch) params.search = nextSearch;
        if (nextCuisine) params.cuisine = nextCuisine;
        router.get('/restaurants', params, { preserveState: true, preserveScroll: true });
    };

    const toggleFavorite = async (e, restaurantId) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isCustomer) return;

        const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';
        setFavMap((prev) => ({ ...prev, [restaurantId]: !prev[restaurantId] }));
        try {
            const res = await fetch(`/favorites/${restaurantId}/toggle`, {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            const data = await res.json();
            if (data.ok) {
                setFavMap((prev) => ({ ...prev, [restaurantId]: !!data.is_favorite }));
            }
        } catch {
            setFavMap((prev) => ({ ...prev, [restaurantId]: !prev[restaurantId] }));
        }
    };

    const openCount = restaurants.filter((r) => r.is_open_now).length;

    return (
        <AppLayout title="Restaurants">
            <div className="max-w-5xl mx-auto space-y-5">
                {/* HERO SEARCH */}
                <div className="relative overflow-hidden bg-gradient-to-br from-orange-500 via-orange-500 to-orange-600 rounded-2xl shadow-xl text-white">
                    <div className="relative p-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center border-2 border-white/30">
                                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-xs text-white/70 uppercase tracking-wider font-medium">Discover</p>
                                <h1 className="text-xl font-bold leading-tight">Restaurants</h1>
                            </div>
                        </div>

                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter(search, filters.cuisine || '');
                            }}
                            className="mb-4"
                        >
                            <div className="relative">
                                <svg className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search restaurants or locations..."
                                    className="w-full bg-white dark:bg-[#141414] border-0 rounded-xl pl-12 pr-12 py-3 text-sm text-neutral-900 dark:text-white placeholder-neutral-400 focus:ring-2 focus:ring-white/50 focus:outline-none shadow-lg"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSearch('');
                                            applyFilter('', filters.cuisine || '');
                                        }}
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                                        aria-label="Clear search"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        </form>

                        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/20">
                            <div>
                                <p className="text-[10px] text-white/70 uppercase tracking-wider font-medium">Open</p>
                                <p className="text-xl font-bold mt-1">{openCount}</p>
                            </div>
                            <div className="border-l border-white/20 pl-3">
                                <p className="text-[10px] text-white/70 uppercase tracking-wider font-medium">Closed</p>
                                <p className="text-xl font-bold mt-1">{restaurants.length - openCount}</p>
                            </div>
                            <div className="border-l border-white/20 pl-3">
                                <p className="text-[10px] text-white/70 uppercase tracking-wider font-medium">Cuisines</p>
                                <p className="text-xl font-bold mt-1">{cuisines.length}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* RECOMMENDED CAROUSEL */}
                <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden">
                    <div className="px-5 py-4 border-b border-neutral-100 dark:border-[#262626] flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-md">
                            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                            </svg>
                        </div>
                        <div>
                            <h2 className="font-bold text-neutral-900 dark:text-white">Recommended for You</h2>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">Fresh picks from open restaurants</p>
                        </div>
                    </div>

                    {loadingRec ? (
                        <div className="p-6 text-center text-sm text-neutral-500">Loading recommendations...</div>
                    ) : recommended.length === 0 ? (
                        <div className="p-8 text-center text-sm text-neutral-500">No recommendations available right now</div>
                    ) : (
                        <div
                            ref={scrollerRef}
                            onMouseEnter={() => { pausedRef.current = true; }}
                            onMouseLeave={() => { pausedRef.current = false; }}
                            onTouchStart={() => { draggingRef.current = true; }}
                            onTouchEnd={() => { draggingRef.current = false; }}
                            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                            className="flex gap-3 overflow-x-auto px-5 py-4 [&::-webkit-scrollbar]:hidden"
                        >
                            {recommended.map((item, idx) => {
                                const path = new URL(item.restaurant_url, window.location.origin).pathname;
                                return (
                                    <Link
                                        key={`${item.id}-${idx}`}
                                        href={`${path}?quick_add=${item.id}&auto_open=1`}
                                        className="flex-shrink-0 w-44 sm:w-48 bg-white dark:bg-[#0a0a0a] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden hover:shadow-lg hover:border-orange-300 transition group"
                                    >
                                        <div className="relative aspect-square overflow-hidden bg-neutral-100 dark:bg-[#141414]">
                                            <img src={item.image_url || '/images/noimg.png'} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                            <div className="absolute bottom-2 left-2 right-2">
                                                <span className="inline-block w-full bg-black/70 backdrop-blur text-white text-[10px] font-semibold px-2 py-1 rounded-full truncate text-center">
                                                    {item.restaurant_name}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="p-3">
                                            <p className="font-bold text-sm text-neutral-900 dark:text-white line-clamp-1 group-hover:text-orange-600">{item.name}</p>
                                            <p className="text-xs font-bold text-orange-600 mt-1">₱{Number(item.price).toFixed(2)}</p>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* CUISINE FILTER PILLS */}
                {cuisines.length > 0 && (
                    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => applyFilter(search, '')}
                                className={`px-3.5 py-2 rounded-full border-2 text-xs font-semibold whitespace-nowrap transition ${
                                    !filters.cuisine
                                        ? 'bg-gradient-to-r from-orange-500 to-orange-600 text-white border-transparent shadow-md'
                                        : 'bg-white dark:bg-[#0a0a0a] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-[#262626] hover:border-orange-400'
                                }`}
                            >
                                All Cuisines
                            </button>
                            {cuisines.map((c) => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => applyFilter(search, c)}
                                    className={`px-3.5 py-2 rounded-full border-2 text-xs font-semibold whitespace-nowrap transition ${
                                        filters.cuisine === c
                                            ? 'bg-gradient-to-r from-orange-500 to-orange-600 text-white border-transparent shadow-md'
                                            : 'bg-white dark:bg-[#0a0a0a] text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-[#262626] hover:border-orange-400'
                                    }`}
                                >
                                    {c}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* RESTAURANTS HEADER + VIEW TOGGLE */}
                {restaurants.length > 0 && (
                    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-4">
                        <div className="flex items-center justify-between flex-wrap gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-md shrink-0">
                                    <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                                    </svg>
                                </div>
                                <div className="min-w-0">
                                    <h2 className="font-bold text-neutral-900 dark:text-white">Restaurants</h2>
                                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                        {restaurants.length} total · {openCount} open
                                    </p>
                                </div>
                            </div>

                            <div className="inline-flex items-center bg-neutral-200 dark:bg-[#0a0a0a] rounded-lg p-1 border border-neutral-200 dark:border-[#262626] shrink-0">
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
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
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
                    </div>
                )}

                {/* RESTAURANTS GRID OR LIST */}
                {restaurants.length === 0 ? (
                    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] p-12 text-center">
                        <p className="font-semibold text-neutral-900 dark:text-white">No restaurants found</p>
                        <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                            Try clearing your filters or check back shortly.
                        </p>
                    </div>
                ) : viewMode === 'grid' ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
                        {restaurants.map((r) => {
                            const isClosed = !r.is_open_now;
                            return (
                                <div key={r.id} className="relative isolate group h-full">
                                    {/* FAVORITE BUTTON (huwag ipakita sa closed) */}
                                    {isCustomer && !isClosed && (
                                        <button
                                            type="button"
                                            onClick={(e) => toggleFavorite(e, r.id)}
                                            aria-label="Toggle favorite"
                                            className="absolute top-2 right-2 z-10 w-9 h-9 rounded-full bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur shadow-md flex items-center justify-center hover:scale-110 transition"
                                        >
                                            <svg
                                                className={`w-5 h-5 ${favMap[r.id] ? 'text-red-500 fill-red-500' : 'text-neutral-400'}`}
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                                fill={favMap[r.id] ? 'currentColor' : 'none'}
                                                strokeWidth={2}
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                                            </svg>
                                        </button>
                                    )}

                                    {/* CARD — Link kung open, div kung closed */}
                                    {isClosed ? (
                                        <div className="h-full bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden opacity-70 cursor-not-allowed flex flex-col">
                                            <div className="relative aspect-[4/3] overflow-hidden shrink-0 bg-neutral-100 dark:bg-dark-850">
                                                <img
                                                    src={r.cover_image_url || '/images/noimg.png'}
                                                    alt={r.name}
                                                    className="absolute inset-0 w-full h-full object-cover grayscale"
                                                />
                                                {/* CLOSED BADGE */}
                                                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                                    <span className="inline-flex items-center gap-1.5 bg-red-600 text-white text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full shadow-lg">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                                        Closed
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="p-3 flex-1 flex flex-col">
                                                <h3 className="font-bold text-neutral-900 dark:text-white text-sm leading-tight line-clamp-1 mb-1">
                                                    {r.name}
                                                </h3>
                                                {r.display_badge && (
                                                    <span className="inline-block text-[10px] bg-neutral-400 text-white px-2 py-0.5 rounded-full font-bold uppercase tracking-wider mb-2 shadow-sm w-fit">
                                                        {r.display_badge}
                                                    </span>
                                                )}
                                                <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1 mb-2">
                                                    {r.address}
                                                </p>
                                                <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-[#262626] mt-auto">
                                                    <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                                                        <span className="text-amber-400">★</span>{' '}
                                                        {Number(r.rating_avg || 0).toFixed(1)}{' '}
                                                        <span className="text-neutral-400 font-normal">({r.rating_count})</span>
                                                    </span>
                                                    <span className="text-[10px] bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 px-2 py-0.5 rounded-full font-bold whitespace-nowrap">
                                                        {r.status_label || 'Closed'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <Link
                                            href={`/restaurants/${r.id}`}
                                            className="h-full bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden hover:shadow-lg hover:border-orange-300 dark:hover:border-orange-800/50 transition flex flex-col"
                                        >
                                            <div className="relative aspect-[4/3] overflow-hidden shrink-0 bg-neutral-100 dark:bg-dark-850">
                                                <img
                                                    src={r.cover_image_url || '/images/noimg.png'}
                                                    alt={r.name}
                                                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                />
                                                <div className="absolute top-2 left-2 z-10">
                                                    <span className="inline-flex items-center gap-1 bg-white/95 dark:bg-[#0a0a0a]/95 backdrop-blur text-green-600 dark:text-green-400 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm border border-green-200 dark:border-green-800">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                                                        Open
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="p-3 flex-1 flex flex-col">
                                                <h3 className="font-bold text-neutral-900 dark:text-white text-sm leading-tight line-clamp-1 group-hover:text-orange-600 transition mb-1">
                                                    {r.name}
                                                </h3>
                                                {r.display_badge && (
                                                    <span className="inline-block text-[10px] bg-gradient-to-r from-orange-500 to-orange-600 text-white px-2 py-0.5 rounded-full font-bold uppercase tracking-wider mb-2 shadow-sm w-fit">
                                                        {r.display_badge}
                                                    </span>
                                                )}
                                                <p className="text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1 mb-2">
                                                    {r.address}
                                                </p>
                                                <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-[#262626] mt-auto">
                                                    <span className="text-xs font-bold text-neutral-900 dark:text-white">
                                                        <span className="text-orange-500">★</span>{' '}
                                                        {Number(r.rating_avg || 0).toFixed(1)}{' '}
                                                        <span className="text-neutral-400 font-normal">({r.rating_count})</span>
                                                    </span>
                                                    <span className="text-[10px] bg-neutral-100 dark:bg-[#262626] text-neutral-600 dark:text-neutral-400 px-2 py-0.5 rounded-full font-bold whitespace-nowrap">
                                                        {r.menu_items_count} items
                                                    </span>
                                                </div>
                                            </div>
                                        </Link>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    /* LIST VIEW */
                    <div className="bg-white dark:bg-[#141414] rounded-2xl border border-neutral-200 dark:border-[#262626] overflow-hidden divide-y divide-neutral-100 dark:divide-[#262626]">
                        {restaurants.map((r) => {
                            const isClosed = !r.is_open_now;
                            return (
                                <div
                                    key={r.id}
                                    className={`relative flex items-center gap-3 px-4 py-3 transition group ${
                                        isClosed
                                            ? 'opacity-70 cursor-not-allowed'
                                            : 'hover:bg-neutral-50 dark:hover:bg-[#0a0a0a]'
                                    }`}
                                >
                                    {/* Main content — Link kung open, div kung closed */}
                                    {isClosed ? (
                                        <div className="flex items-center gap-3 flex-1 min-w-0">
                                            <div className="relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-neutral-100">
                                                <img src={r.cover_image_url || '/images/noimg.png'} alt={r.name} className="w-full h-full object-cover grayscale" />
                                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                                    <span className="text-[9px] text-white font-bold uppercase">Closed</span>
                                                </div>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-0.5">
                                                    <p className="font-bold text-sm text-neutral-700 dark:text-neutral-300 truncate">
                                                        {r.name}
                                                    </p>
                                                    {r.display_badge && (
                                                        <span className="text-[10px] bg-neutral-400 text-white px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wide flex-shrink-0">
                                                            {r.display_badge}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                                                    {r.address}
                                                </p>
                                            </div>
                                            <div className="flex-shrink-0 text-right hidden sm:block">
                                                <p className="text-xs font-bold text-neutral-500 dark:text-neutral-400">
                                                    <span className="text-amber-400">★</span>{' '}
                                                    {Number(r.rating_avg || 0).toFixed(1)}
                                                </p>
                                                <span className="text-[10px] text-red-500 font-bold">{r.status_label || 'Closed'}</span>
                                            </div>
                                        </div>
                                    ) : (
                                        <Link href={`/restaurants/${r.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                                            <div className="relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-neutral-100">
                                                <img src={r.cover_image_url || '/images/noimg.png'} alt={r.name} className="w-full h-full object-cover" />
                                                <span className="absolute top-1 right-1 w-3 h-3 rounded-full border-2 border-white dark:border-[#141414] bg-green-500" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-0.5">
                                                    <p className="font-bold text-sm text-neutral-900 dark:text-white truncate group-hover:text-orange-600 transition">
                                                        {r.name}
                                                    </p>
                                                    {r.display_badge && (
                                                        <span className="text-[10px] bg-gradient-to-r from-orange-500 to-orange-600 text-white px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wide flex-shrink-0">
                                                            {r.display_badge}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                                                    {r.address}
                                                </p>
                                            </div>
                                            <div className="flex-shrink-0 text-right hidden sm:block">
                                                <p className="text-xs font-bold text-neutral-900 dark:text-white">
                                                    <span className="text-orange-500">★</span>{' '}
                                                    {Number(r.rating_avg || 0).toFixed(1)}
                                                </p>
                                                <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
                                                    {r.menu_items_count} items
                                                </p>
                                            </div>
                                        </Link>
                                    )}

                                    {/* Favorite — huwag ipakita sa closed */}
                                    {isCustomer && !isClosed && (
                                        <button
                                            type="button"
                                            onClick={(e) => toggleFavorite(e, r.id)}
                                            aria-label="Toggle favorite"
                                            className="flex-shrink-0 w-9 h-9 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#262626] flex items-center justify-center transition"
                                        >
                                            <svg
                                                className={`w-5 h-5 ${favMap[r.id] ? 'text-red-500 fill-red-500' : 'text-neutral-400'}`}
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                                fill={favMap[r.id] ? 'currentColor' : 'none'}
                                                strokeWidth={2}
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                                            </svg>
                                        </button>
                                    )}

                                    {!isClosed && (
                                        <svg className="w-4 h-4 text-neutral-400 flex-shrink-0 group-hover:translate-x-0.5 group-hover:text-orange-600 transition" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                        </svg>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}