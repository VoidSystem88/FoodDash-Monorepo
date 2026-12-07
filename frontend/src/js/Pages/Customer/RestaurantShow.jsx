import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

const MENU_VIEW_KEY = 'fooddash_menu_view';

export default function RestaurantShow({ restaurant, menuItems = [], reviews = [] }) {
    const { auth = {}, branding = {}, flash = {} } = usePage().props;
    const user = auth?.user;
    const isCustomer = user?.role === 'customer';

    const deliveryFee = Number(branding.defaultDeliveryFee || 0);

    const [activeTab, setActiveTab] = useState(() => {
    // Kung may #review-<id> sa URL, awtomatikong buksan ang Reviews tab
    if (typeof window !== 'undefined' && window.location.hash.startsWith('#review-')) {
        return 'reviews';
    }
    return 'menu';
});
    const [viewMode, setViewMode] = useState(() => {
        const saved = localStorage.getItem(MENU_VIEW_KEY);
        return saved === 'list' || saved === 'grid' ? saved : 'grid';
    });

    // Cart state: { [menuItemId]: quantity }
    const [cart, setCart] = useState({});

    // Favorite restaurant & foods
    const [isFavRestaurant, setIsFavRestaurant] = useState(!!restaurant.is_favorited);
    const [favFoods, setFavFoods] = useState(() => {
        const m = {};
        menuItems.forEach((item) => {
            m[item.id] = !!item.is_favorited;
        });
        return m;
    });

    // Checkout form state
    const [address, setAddress] = useState('');
    const [lat, setLat] = useState('');
    const [lng, setLng] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [searching, setSearching] = useState(false);
    const [locating, setLocating] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState('cod');
    const [showOtherPayments, setShowOtherPayments] = useState(false);
    const [paymentReference, setPaymentReference] = useState('');
    const [submittingOrder, setSubmittingOrder] = useState(false);
    const searchDebounceRef = useRef(null);
    const checkoutRef = useRef(null);

    const [reviewList, setReviewList] = useState(reviews);
    useEffect(() => {
        setReviewList(reviews);
    }, [reviews]);

    const changeViewMode = (mode) => {
        setViewMode(mode);
        try {
            localStorage.setItem(MENU_VIEW_KEY, mode);
        } catch {
            // ignore
        }
    };

    // Handle quick_add query param & reorder_items flash
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const quickAddId = Number(params.get('quick_add'));
        const autoOpen = params.get('auto_open') === '1';
        // Scroll sa review kung may hash
        if (window.location.hash.startsWith('#review-')) {
            const reviewId = window.location.hash.replace('#review-', '');
            setTimeout(() => {
                const el = document.getElementById(`review-${reviewId}`);
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    // Optional: i-highlight
                    el.classList.add('ring-2', 'ring-orange-400', 'rounded-xl');
                    setTimeout(() => el.classList.remove('ring-2', 'ring-orange-400', 'rounded-xl'), 3000);
                }
            }, 500);
        }
        if (quickAddId && menuItems.some((m) => m.id === quickAddId)) {
            setCart((prev) => ({ ...prev, [quickAddId]: (prev[quickAddId] || 0) + 1 }));
            if (autoOpen) {
                setTimeout(() => {
                    checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 150);
            }
        }

        if (Array.isArray(flash.reorder_items) && flash.reorder_items.length > 0) {
            const next = {};
            flash.reorder_items.forEach((ri) => {
                if (menuItems.some((m) => m.id === ri.menu_item_id)) {
                    next[ri.menu_item_id] = ri.quantity;
                }
            });
            if (Object.keys(next).length > 0) {
                setCart(next);
                setTimeout(() => {
                    checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 150);
            }
        }
    }, [restaurant.id]);

    const cartItems = useMemo(() => {
        return Object.entries(cart)
            .filter(([, qty]) => qty > 0)
            .map(([id, qty]) => {
                const item = menuItems.find((m) => m.id === Number(id));
                return item ? { ...item, quantity: qty } : null;
            })
            .filter(Boolean);
    }, [cart, menuItems]);

    const totalItems = cartItems.reduce((acc, i) => acc + i.quantity, 0);
    const foodCost = cartItems.reduce((acc, i) => acc + Number(i.price) * i.quantity, 0);
    const grandTotal = foodCost + deliveryFee;

    const addItem = (id) => setCart((prev) => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
    const decItem = (id) =>
        setCart((prev) => {
            const nextQty = (prev[id] || 0) - 1;
            if (nextQty <= 0) {
                const copy = { ...prev };
                delete copy[id];
                return copy;
            }
            return { ...prev, [id]: nextQty };
        });

    const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';

    const toggleFavRestaurant = async () => {
        if (!isCustomer) return;
        setIsFavRestaurant((v) => !v);
        try {
            const res = await fetch(`/favorites/${restaurant.id}/toggle`, {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            const data = await res.json();
            if (data.ok) setIsFavRestaurant(!!data.is_favorite);
        } catch {
            setIsFavRestaurant((v) => !v);
        }
    };

    const toggleFavFood = async (foodId) => {
        if (!isCustomer) return;
        setFavFoods((prev) => ({ ...prev, [foodId]: !prev[foodId] }));
        try {
            const res = await fetch(`/favorites/food/${foodId}/toggle`, {
                method: 'POST',
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            const data = await res.json();
            if (data.ok) setFavFoods((prev) => ({ ...prev, [foodId]: !!data.is_favorite }));
        } catch {
            setFavFoods((prev) => ({ ...prev, [foodId]: !prev[foodId] }));
        }
    };

    const handleAddressInput = (val) => {
        setAddress(val);
        setLat('');
        setLng('');
        clearTimeout(searchDebounceRef.current);

        if (val.trim().length < 3) {
            setSuggestions([]);
            return;
        }

        searchDebounceRef.current = setTimeout(async () => {
            setSearching(true);
            try {
                const res = await fetch(
                    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(val)}&limit=5`,
                    { headers: { 'Accept-Language': 'en' } }
                );
                const data = await res.json();
                setSuggestions(Array.isArray(data) ? data : []);
            } catch {
                setSuggestions([]);
            } finally {
                setSearching(false);
            }
        }, 400);
    };

    const selectSuggestion = (s) => {
        setAddress(s.display_name);
        setLat(String(s.lat));
        setLng(String(s.lon));
        setSuggestions([]);
    };

    const useCurrentLocation = () => {
        if (!navigator.geolocation) {
            alert('Geolocation is not supported by your browser.');
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const curLat = pos.coords.latitude;
                const curLng = pos.coords.longitude;
                setLat(String(curLat));
                setLng(String(curLng));
                try {
                    const res = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${curLat}&lon=${curLng}`,
                        { headers: { 'Accept-Language': 'en' } }
                    );
                    const data = await res.json();
                    setAddress(data.display_name || `${curLat.toFixed(5)}, ${curLng.toFixed(5)}`);
                } catch {
                    setAddress(`${curLat.toFixed(5)}, ${curLng.toFixed(5)}`);
                } finally {
                    setLocating(false);
                }
            },
            () => {
                setLocating(false);
                alert('Unable to retrieve your location. Please type your address.');
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    };

    const placeOrder = (e) => {
        e.preventDefault();
        if (!address || !lat || !lng || cartItems.length === 0 || submittingOrder) return;
        setSubmittingOrder(true);
        router.post(
            '/orders',
            {
                restaurant_id: restaurant.id,
                delivery_address: address,
                delivery_lat: lat,
                delivery_lng: lng,
                payment_method: paymentMethod,
                payment_reference: paymentMethod === 'cod' ? null : paymentReference,
                items: cartItems.map((i) => ({
                    menu_item_id: i.id,
                    quantity: i.quantity,
                })),
            },
            {
                onFinish: () => setSubmittingOrder(false),
            }
        );
    };

    const voteReview = async (reviewId, voteType) => {
        if (!isCustomer) return;
        const res = await fetch(`/reviews/${reviewId}/vote`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-CSRF-TOKEN': csrf,
            },
            body: JSON.stringify({ vote_type: voteType }),
        });
        const data = await res.json();
        if (data.ok) {
            setReviewList((prev) =>
                prev.map((rev) =>
                    rev.id === reviewId
                        ? {
                              ...rev,
                              helpful_count: data.helpful,
                              not_helpful_count: data.not_helpful,
                              user_vote: data.user_vote,
                          }
                        : rev
                )
            );
        }
    };

    return (
        <AppLayout title={restaurant.name}>
            <div className="max-w-6xl mx-auto space-y-6 pb-24 lg:pb-8">
                {/* HERO HEADER — PFP properly layered ABOVE cover photo */}
                <div className="relative isolate bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 overflow-hidden shadow-sm">
                    <div className="relative h-40 sm:h-52 bg-gray-100 dark:bg-dark-850">
                        <img
                            src={restaurant.cover_image_url || '/images/noimg.png'}
                            alt={restaurant.name}
                            className="w-full h-full object-cover"
                        />
                        <Link
                            href="/restaurants"
                            aria-label="Back to Restaurants"
                            className="absolute top-4 left-4 w-10 h-10 rounded-full bg-white/90 dark:bg-dark-800/90 backdrop-blur flex items-center justify-center shadow-md hover:bg-white dark:hover:bg-dark-700 transition z-20"
                        >
                            <svg className="w-5 h-5 text-gray-700 dark:text-neutral-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                            </svg>
                        </Link>
                        {isCustomer && (
                            <button
                                type="button"
                                onClick={toggleFavRestaurant}
                                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 dark:bg-dark-800/90 flex items-center justify-center shadow-lg hover:scale-110 transition z-20"
                                title="Toggle Favorite"
                                aria-label="Toggle Favorite"
                            >
                                <svg
                                    className={`w-5 h-5 ${isFavRestaurant ? 'text-red-500 fill-red-500' : 'text-gray-400 dark:text-neutral-400'}`}
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    fill={isFavRestaurant ? 'currentColor' : 'none'}
                                    strokeWidth={2}
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                                    />
                                </svg>
                            </button>
                        )}
                    </div>

                    <div className="relative z-10 px-6 -mt-12 pb-6">
                        <div className="flex items-end gap-4">
                            <div className="w-24 h-24 rounded-2xl bg-white dark:bg-dark-800 border-4 border-white dark:border-dark-800 shadow-lg flex-shrink-0 overflow-hidden relative z-10">
                                <img
                                    src={restaurant.profile_image_url || '/images/noimg.png'}
                                    alt={restaurant.name}
                                    className="w-full h-full object-cover"
                                />
                            </div>

                            <div className="flex-1 pb-1 min-w-0 pt-12 sm:pt-0">
                                <h1 className="text-2xl font-bold text-gray-900 dark:text-neutral-100 leading-tight truncate">
                                    {restaurant.name}
                                </h1>
                                {restaurant.display_badge && (
                                    <span className="inline-block mt-1 text-xs px-2.5 py-0.5 rounded-full bg-amber-800 dark:bg-amber-900 text-white font-bold uppercase tracking-wider">
                                        {restaurant.display_badge}
                                    </span>
                                )}
                            </div>
                        </div>

                        <p className="text-sm text-gray-500 dark:text-neutral-400 mt-4">{restaurant.address}</p>
                        <div className="flex items-center gap-4 text-xs text-gray-600 dark:text-neutral-400 mt-3 pt-3 border-t border-gray-100 dark:border-dark-700 flex-wrap">
                            <span className="font-semibold text-amber-500">
                                ★ {Number(restaurant.rating_avg || 0).toFixed(1)} ({restaurant.rating_count} reviews)
                            </span>
                            <span
                                className={`font-semibold ${
                                    restaurant.is_open_now ? 'text-green-600 dark:text-green-400' : 'text-red-500'
                                }`}
                            >
                                {restaurant.status_label}
                            </span>
                            {restaurant.prep_time_minutes && <span>Prep ~{restaurant.prep_time_minutes} mins</span>}
                        </div>
                    </div>
                </div>

                {/* MENU / REVIEWS TABS */}
                <div className="flex gap-6 border-b border-gray-200 dark:border-dark-700">
                    <button
                        type="button"
                        onClick={() => setActiveTab('menu')}
                        className={`pb-3 text-sm font-semibold border-b-2 transition ${
                            activeTab === 'menu'
                                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                                : 'border-transparent text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-neutral-200'
                        }`}
                    >
                        Menu
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('reviews')}
                        className={`pb-3 text-sm font-semibold border-b-2 transition inline-flex items-center gap-1.5 ${
                            activeTab === 'reviews'
                                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                                : 'border-transparent text-gray-500 dark:text-neutral-400 hover:text-gray-700 dark:hover:text-neutral-200'
                        }`}
                    >
                        <span>Reviews</span>
                        {restaurant.rating_count > 0 && (
                            <span className="bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 text-xs font-bold px-2 py-0.5 rounded-full">
                                {restaurant.rating_count}
                            </span>
                        )}
                    </button>
                </div>

                {/* MENU + INLINE CHECKOUT (2-COLUMN LAYOUT) */}
                {activeTab === 'menu' ? (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* LEFT: MENU HEADER + VIEW TOGGLE + ITEMS */}
                        <div className="lg:col-span-2 space-y-4">
                            <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-4 flex items-center justify-between flex-wrap gap-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/40 flex items-center justify-center text-orange-600">
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h2 className="font-bold text-gray-900 dark:text-neutral-100">Menu</h2>
                                        <p className="text-xs text-gray-500 dark:text-neutral-400">
                                            {menuItems.length} items
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1 bg-gray-200 dark:bg-dark-700 rounded-lg p-1">
                                    <button
                                        type="button"
                                        onClick={() => changeViewMode('grid')}
                                        title="Card view"
                                        className={`p-2 rounded-md transition ${
                                            viewMode === 'grid'
                                                ? 'bg-white dark:bg-dark-800 shadow-sm text-orange-600 dark:text-orange-400'
                                                : 'text-gray-500 dark:text-neutral-400'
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
                                        className={`p-2 rounded-md transition ${
                                            viewMode === 'list'
                                                ? 'bg-white dark:bg-dark-800 shadow-sm text-orange-600 dark:text-orange-400'
                                                : 'text-gray-500 dark:text-neutral-400'
                                        }`}
                                    >
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                                        </svg>
                                    </button>
                                </div>
                            </div>

                            {menuItems.length === 0 ? (
                                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-10 text-center text-sm text-gray-500">
                                    No available menu items right now.
                                </div>
                            ) : viewMode === 'grid' ? (
                                <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
                                    {menuItems.map((item) => {
                                        const qty = cart[item.id] || 0;
                                        return (
                                            <div
                                                key={item.id}
                                                className="relative isolate bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 overflow-hidden hover:shadow-lg hover:border-orange-300 transition group flex flex-col"
                                            >
                                                <div className="relative aspect-square overflow-hidden bg-gray-100 dark:bg-dark-850">
                                                    <img
                                                        src={item.image_url || '/images/noimg.png'}
                                                        alt={item.name}
                                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                    />
                                                    {isCustomer && (
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleFavFood(item.id)}
                                                            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/95 dark:bg-dark-800/95 shadow flex items-center justify-center"
                                                            title="Favorite food"
                                                            aria-label="Favorite food"
                                                        >
                                                            <svg
                                                                className={`w-4 h-4 ${favFoods[item.id] ? 'text-red-500 fill-red-500' : 'text-gray-400 dark:text-neutral-400'}`}
                                                                viewBox="0 0 24 24"
                                                                stroke="currentColor"
                                                                fill={favFoods[item.id] ? 'currentColor' : 'none'}
                                                                strokeWidth={2}
                                                            >
                                                                <path
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                    d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                                                                />
                                                            </svg>
                                                        </button>
                                                    )}
                                                    {qty > 0 && (
                                                        <span className="absolute top-2 left-2 bg-orange-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow">
                                                            {qty} in cart
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="p-3 flex flex-col flex-1">
                                                    <h3 className="font-bold text-sm text-gray-900 dark:text-neutral-100 line-clamp-1 mb-1">
                                                        {item.name}
                                                    </h3>
                                                    {item.description && (
                                                        <p className="text-xs text-gray-500 dark:text-neutral-400 line-clamp-2 mb-2 flex-1">
                                                            {item.description}
                                                        </p>
                                                    )}
                                                    <div className="flex items-center justify-between gap-2 mt-auto pt-2 border-t border-gray-100 dark:border-dark-700">
                                                        <span className="font-bold text-orange-600 dark:text-orange-400 text-sm">
                                                            ₱{Number(item.price).toFixed(0)}
                                                        </span>
                                                        {qty === 0 ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => addItem(item.id)}
                                                                className="bg-orange-600 hover:bg-orange-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition"
                                                            >
                                                                + Add
                                                            </button>
                                                        ) : (
                                                            <div className="flex items-center gap-1 bg-orange-50 dark:bg-orange-950/30 rounded-lg p-0.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => decItem(item.id)}
                                                                    className="w-7 h-7 rounded-md bg-white dark:bg-dark-800 text-orange-600 font-bold shadow-sm"
                                                                >
                                                                    −
                                                                </button>
                                                                <span className="w-6 text-center font-bold text-sm text-orange-600">
                                                                    {qty}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => addItem(item.id)}
                                                                    className="w-7 h-7 rounded-md bg-orange-600 text-white font-bold shadow-sm"
                                                                >
                                                                    +
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 overflow-hidden divide-y divide-gray-100 dark:divide-dark-700">
                                    {menuItems.map((item) => {
                                        const qty = cart[item.id] || 0;
                                        return (
                                            <div
                                                key={item.id}
                                                className="px-4 py-3 hover:bg-gray-50 dark:hover:bg-dark-850 transition flex items-center gap-3"
                                            >
                                                <img
                                                    src={item.image_url || '/images/noimg.png'}
                                                    alt={item.name}
                                                    className="w-14 h-14 rounded-xl object-cover flex-shrink-0 bg-gray-100"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-semibold text-sm text-gray-900 dark:text-neutral-100 truncate">
                                                        {item.name}
                                                    </p>
                                                    {item.description && (
                                                        <p className="text-xs text-gray-500 dark:text-neutral-400 truncate">
                                                            {item.description}
                                                        </p>
                                                    )}
                                                    <p className="text-sm font-bold text-orange-600 dark:text-orange-400 mt-0.5">
                                                        ₱{Number(item.price).toFixed(2)}
                                                    </p>
                                                </div>
                                                {isCustomer && (
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleFavFood(item.id)}
                                                        className="w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-dark-700 flex items-center justify-center flex-shrink-0 transition"
                                                        aria-label="Favorite food"
                                                    >
                                                        <svg
                                                            className={`w-4 h-4 ${favFoods[item.id] ? 'text-red-500 fill-red-500' : 'text-gray-400 dark:text-neutral-400'}`}
                                                            viewBox="0 0 24 24"
                                                            stroke="currentColor"
                                                            fill={favFoods[item.id] ? 'currentColor' : 'none'}
                                                            strokeWidth={2}
                                                        >
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                                                            />
                                                        </svg>
                                                    </button>
                                                )}
                                                {qty === 0 ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => addItem(item.id)}
                                                        className="bg-orange-600 hover:bg-orange-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold"
                                                    >
                                                        Add
                                                    </button>
                                                ) : (
                                                    <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-dark-850 rounded-lg p-0.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => decItem(item.id)}
                                                            className="w-7 h-7 rounded-md bg-white dark:bg-dark-800 text-gray-900 dark:text-neutral-100 font-bold"
                                                        >
                                                            −
                                                        </button>
                                                        <span className="w-5 text-center font-bold text-sm text-gray-900 dark:text-neutral-100">{qty}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => addItem(item.id)}
                                                            className="w-7 h-7 rounded-md bg-orange-600 text-white font-bold"
                                                        >
                                                            +
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* RIGHT: INLINE CHECKOUT / BUY TRANSACTION PANEL */}
                        <div ref={checkoutRef} id="checkout-panel" className="lg:sticky lg:top-20 h-fit">
                            <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 shadow-sm overflow-hidden">
                                <div className="px-5 py-4 border-b border-gray-100 dark:border-dark-700 flex items-center justify-between bg-gray-50 dark:bg-dark-850">
                                    <div>
                                        <h2 className="font-bold text-gray-900 dark:text-neutral-100">Your Order</h2>
                                        <p className="text-xs text-gray-500 dark:text-neutral-400">
                                            {totalItems === 0 ? 'Empty cart' : `${totalItems} item${totalItems > 1 ? 's' : ''}`}
                                        </p>
                                    </div>
                                    {totalItems > 0 && (
                                        <span className="bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 text-xs font-bold px-2.5 py-1 rounded-full">
                                            {totalItems}
                                        </span>
                                    )}
                                </div>

                                <div className="p-5 max-h-60 overflow-y-auto">
                                    {cartItems.length === 0 ? (
                                        <p className="text-sm text-center text-gray-400 py-4">
                                            Add items from the menu to start your order.
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            {cartItems.map((item) => (
                                                <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
                                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                                        <span className="w-6 h-6 rounded-md bg-orange-100 dark:bg-orange-950/40 text-orange-700 text-xs font-bold flex items-center justify-center flex-shrink-0">
                                                            {item.quantity}
                                                        </span>
                                                        <span className="text-gray-800 dark:text-neutral-200 truncate">
                                                            {item.name}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2 flex-shrink-0">
                                                        <span className="font-semibold text-gray-900 dark:text-neutral-100">
                                                            ₱{(Number(item.price) * item.quantity).toFixed(2)}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => decItem(item.id)}
                                                            className="text-xs text-gray-400 hover:text-red-500 px-1"
                                                        >
                                                            −
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* TOTAL FEE BREAKDOWN (ALWAYS VISIBLE WHEN ITEMS > 0 OR SHOW FEE INFO) */}
                                <div className="px-5 py-4 border-t border-gray-100 dark:border-dark-700 space-y-2 text-sm bg-gray-50 dark:bg-dark-850">
                                    <div className="flex justify-between text-gray-600 dark:text-neutral-400">
                                        <span>Food cost</span>
                                        <span className="font-medium text-gray-900 dark:text-neutral-100">
                                            ₱{foodCost.toFixed(2)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-gray-600 dark:text-neutral-400">
                                        <span>Delivery fee</span>
                                        <span className="font-medium text-gray-900 dark:text-neutral-100">
                                            ₱{deliveryFee.toFixed(2)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between font-bold text-gray-900 dark:text-neutral-100 pt-2 border-t border-gray-200 dark:border-dark-600 text-base">
                                        <span>Total</span>
                                        <span className="text-orange-600 dark:text-orange-400">
                                            ₱{(totalItems > 0 ? grandTotal : 0).toFixed(2)}
                                        </span>
                                    </div>
                                </div>

                                <div className="p-5 border-t border-gray-100 dark:border-dark-700">
                                    {!user ? (
                                        <div className="text-center space-y-2">
                                            <p className="text-xs text-gray-500">Sign in to complete your order</p>
                                            <Link
                                                href="/login"
                                                className="block w-full bg-orange-600 text-white py-2.5 rounded-xl text-sm font-bold"
                                            >
                                                Sign In
                                            </Link>
                                            <Link
                                                href="/register"
                                                className="block w-full border border-orange-500 text-orange-600 py-2.5 rounded-xl text-sm font-bold"
                                            >
                                                Create Account
                                            </Link>
                                        </div>
                                    ) : !isCustomer ? (
                                        <p className="text-xs text-center text-red-500">
                                            Only customer accounts can place orders.
                                        </p>
                                    ) : (
                                        <form onSubmit={placeOrder} className="space-y-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-700 dark:text-neutral-300 mb-1.5 uppercase">
                                                    Delivery Address
                                                </label>
                                                <input
                                                    type="text"
                                                    value={address}
                                                    onChange={(e) => handleAddressInput(e.target.value)}
                                                    placeholder="Start typing your address..."
                                                    required
                                                    className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-xl px-3.5 py-2.5 text-sm"
                                                />
                                                {searching && <p className="text-xs text-gray-400 mt-1">Searching...</p>}
                                                {suggestions.length > 0 && (
                                                    <div className="mt-1 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                                                        {suggestions.map((s, idx) => (
                                                            <button
                                                                key={idx}
                                                                type="button"
                                                                onClick={() => selectSuggestion(s)}
                                                                className="w-full text-left px-3 py-2 text-xs text-gray-800 dark:text-neutral-200 hover:bg-orange-50 dark:hover:bg-orange-950/30 border-b border-gray-100 dark:border-dark-700 last:border-0"
                                                            >
                                                                {s.display_name}
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>

                                            <button
                                                type="button"
                                                onClick={useCurrentLocation}
                                                disabled={locating}
                                                className="w-full flex items-center justify-center gap-2 text-xs font-semibold text-orange-600 dark:text-orange-400 border-2 border-dashed border-orange-300 dark:border-orange-800 rounded-xl py-2.5 bg-orange-50 dark:bg-orange-950/30 disabled:opacity-50"
                                            >
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                                <span>{locating ? 'Getting location...' : 'Use my current location'}</span>
                                            </button>

                                            {lat && lng && (
                                                <p className="text-xs text-green-600 dark:text-green-400 font-medium">
                                                    ✓ Location confirmed
                                                </p>
                                            )}

                                            {/* PAYMENT METHOD */}
                                            <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-dark-700">
                                                <label className="block text-xs font-semibold text-gray-700 dark:text-neutral-300 uppercase">
                                                    Payment Method
                                                </label>

                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setPaymentMethod('cod');
                                                        setPaymentReference('');
                                                    }}
                                                    className={`w-full text-left p-3 rounded-xl border-2 text-sm font-semibold text-gray-900 dark:text-neutral-100 transition ${
                                                        paymentMethod === 'cod'
                                                            ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/30'
                                                            : 'border-gray-200 dark:border-dark-600'
                                                    }`}
                                                >
                                                    Cash on Delivery
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => setShowOtherPayments((v) => !v)}
                                                    className="text-xs font-semibold text-orange-600 dark:text-orange-400 hover:underline"
                                                >
                                                    {showOtherPayments ? 'Hide other methods ▲' : 'Pay another method ▼'}
                                                </button>

                                                {showOtherPayments && (
                                                    <div className="space-y-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setPaymentMethod('gcash')}
                                                            className={`w-full text-left p-3 rounded-xl border-2 text-sm font-semibold text-gray-900 dark:text-neutral-100 ${
                                                                paymentMethod === 'gcash'
                                                                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30'
                                                                    : 'border-gray-200 dark:border-dark-600'
                                                            }`}
                                                        >
                                                            GCash {branding.gcashNumber ? `(${branding.gcashNumber})` : ''}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setPaymentMethod('maya')}
                                                            className={`w-full text-left p-3 rounded-xl border-2 text-sm font-semibold text-gray-900 dark:text-neutral-100 ${
                                                                paymentMethod === 'maya'
                                                                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
                                                                    : 'border-gray-200 dark:border-dark-600'
                                                            }`}
                                                        >
                                                            Maya {branding.mayaNumber ? `(${branding.mayaNumber})` : ''}
                                                        </button>

                                                        {(paymentMethod === 'gcash' || paymentMethod === 'maya') && (
                                                            <input
                                                                type="text"
                                                                value={paymentReference}
                                                                onChange={(e) => setPaymentReference(e.target.value)}
                                                                required
                                                                placeholder="Enter payment reference number"
                                                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 dark:text-neutral-100 rounded-xl px-3.5 py-2.5 text-sm"
                                                            />
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            <button
                                                type="submit"
                                                disabled={
                                                    totalItems === 0 ||
                                                    !lat ||
                                                    !lng ||
                                                    submittingOrder ||
                                                    !restaurant.is_open_now
                                                }
                                                className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white py-3 rounded-xl font-bold text-sm shadow-lg hover:from-orange-600 hover:to-orange-700 disabled:opacity-40 transition"
                                            >
                                                {submittingOrder
                                                    ? 'Placing Order...'
                                                    : totalItems === 0
                                                      ? 'Add items to order'
                                                      : !lat || !lng
                                                        ? 'Confirm delivery location'
                                                        : `Place Order · ₱${grandTotal.toFixed(2)}`}
                                            </button>
                                        </form>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    /* REVIEWS TAB */
                    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-5 sm:p-6 space-y-4">
                        <h2 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                            Customer Reviews ({restaurant.rating_count})
                        </h2>
                        {reviewList.length === 0 ? (
                            <p className="text-sm text-gray-500 dark:text-neutral-400">No reviews yet.</p>
                        ) : (
                            <div className="divide-y divide-gray-100 dark:divide-dark-700 space-y-4">
                                {reviewList.map((rev) => (
                                    <div 
                                        key={rev.id} 
                                        id={`review-${rev.id}`} 
                                        className="pt-4 first:pt-0 space-y-2 transition-all duration-500"
                                    >
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <p className="font-semibold text-sm text-gray-900 dark:text-neutral-100">
                                                        {rev.user_name}
                                                    </p>
                                                    {rev.is_anonymous && (
                                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-semibold">
                                                            Anonymous
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-amber-500">
                                                    {'★'.repeat(rev.rating)}
                                                    {'☆'.repeat(5 - rev.rating)}
                                                </p>
                                            </div>
                                            <span className="text-xs text-gray-400">{rev.created_at_human}</span>
                                        </div>
                                        {rev.title && (
                                            <p className="font-semibold text-sm text-gray-900 dark:text-neutral-100">
                                                {rev.title}
                                            </p>
                                        )}
                                        <p className="text-sm text-gray-600 dark:text-neutral-300">{rev.body}</p>
                                        {rev.replies?.length > 0 && (
                                            <div className="ml-4 p-3 bg-gray-50 dark:bg-dark-850 rounded-xl text-xs text-gray-700 dark:text-neutral-300">
                                                <span className="font-bold text-orange-600">Restaurant reply: </span>
                                                {rev.replies[0].body}
                                            </div>
                                        )}
                                        {isCustomer && !(rev.is_own_review ?? user?.id === rev.user_id) && (
                                            <div className="flex gap-3 text-xs pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => voteReview(rev.id, 'helpful')}
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition ${
                                                        rev.user_vote === 'helpful'
                                                            ? 'border-orange-500 text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40'
                                                            : 'border-gray-200 dark:border-dark-600 text-gray-500 dark:text-neutral-400'
                                                    }`}
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
                                                    </svg>
                                                    <span>Helpful ({rev.helpful_count})</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => voteReview(rev.id, 'not_helpful')}
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition ${
                                                        rev.user_vote === 'not_helpful'
                                                            ? 'border-red-400 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40'
                                                            : 'border-gray-200 dark:border-dark-600 text-gray-500 dark:text-neutral-400'
                                                    }`}
                                                >
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M10 14H5.236a2 2 0 01-1.789-2.894l3.5-7A2 2 0 018.736 3h4.018a2 2 0 01.485.06l3.76.94m-7 10v5a2 2 0 002 2h.095c.5 0 .905-.405.905-.905 0-.714.211-1.412.608-2.006L17 13V4m-7 10h2m5-10h2a2 2 0 012 2v6a2 2 0 01-2 2h-2.5" />
                                                    </svg>
                                                    <span>({rev.not_helpful_count})</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* MOBILE JUMP-TO-CHECKOUT BAR */}
                {totalItems > 0 && activeTab === 'menu' && (
                    <div className="lg:hidden fixed bottom-20 left-4 right-20 z-30">
                        <button
                            type="button"
                            onClick={() => checkoutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                            className="w-full bg-gradient-to-r from-orange-500 to-orange-600 text-white px-4 py-3 rounded-xl shadow-lg flex items-center justify-between font-bold text-xs"
                        >
                            <span>{totalItems} in cart · Checkout</span>
                            <span>₱{grandTotal.toFixed(2)}</span>
                        </button>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
