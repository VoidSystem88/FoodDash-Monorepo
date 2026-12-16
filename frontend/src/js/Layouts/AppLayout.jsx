import { useCallback, useEffect, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AiBubble from '../Components/AiBubble';
import FloatingAppDownload from '../Components/FloatingAppDownload';
import NearbyRadarModal from '../Components/NearbyRadarModal';
import NotificationIcon from '../Components/NotificationIcon';
import { playAlertBeep, useVisibilityPolling } from '../utils/polling';

export default function AppLayout({ title, children }) {
    const {
        appName = 'FoodDash',
        auth = {},
        branding = {},
        flash = {},
        unreadNotificationsCount = 0,
    } = usePage().props;
    const { url } = usePage();
    const user = auth?.user;

    const [notifOpen, setNotifOpen] = useState(false);
    const [radarOpen, setRadarOpen] = useState(false);
    const [isOffline, setIsOffline] = useState(() =>
        typeof window !== 'undefined' &&
        !window.navigator?.userAgent?.includes('DashBiteApp') &&
        window.navigator?.onLine === false
    );
    const handleCloseRadar = useCallback(() => setRadarOpen(false), []);

    useEffect(() => {
        if (typeof window === 'undefined' || window.navigator?.userAgent?.includes('DashBiteApp')) {
            return undefined;
        }
        const goOffline = () => setIsOffline(true);
        const goOnline = () => setIsOffline(false);
        window.addEventListener('offline', goOffline);
        window.addEventListener('online', goOnline);
        return () => {
            window.removeEventListener('offline', goOffline);
            window.removeEventListener('online', goOnline);
        };
    }, []);
    const [notifications, setNotifications] = useState([]);
    const [unreadNotifs, setUnreadNotifs] = useState(unreadNotificationsCount);
    const [chatUnread, setChatUnread] = useState(0);
    const [slideDownOffers, setSlideDownOffers] = useState([]);
    const notifRef = useRef(null);
    const prevUnreadRef = useRef(null);
    const seenSlideOfferIdsRef = useRef(null);

    // ==========================================
    // THEME SYNC (DATABASE-DRIVEN)
    // ==========================================
    useEffect(() => {
        if (typeof document === 'undefined') return undefined;
        if (!user) {
            document.documentElement.classList.remove('dark');
            return undefined;
        }

        const mode = user.theme || 'light';
        localStorage.setItem('theme', mode);

        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        const apply = () => {
            const shouldBeDark = mode === 'dark' || (mode === 'system' && mq.matches);
            document.documentElement.classList.toggle('dark', shouldBeDark);
        };

        apply();

        if (mode === 'system') {
            mq.addEventListener('change', apply);
            return () => mq.removeEventListener('change', apply);
        }

        return undefined;
    }, [user?.id, user?.theme]);

    // ==========================================
    // PWA FIX: Disable zoom & long-press
    // ==========================================
    useEffect(() => {
        const handleContextMenu = (e) => {
            if (e.target.closest('img') || e.target.closest('button') || e.target.closest('a')) {
                e.preventDefault();
            }
        };

        const handleTouchStart = (e) => {
            if (e.touches.length > 1) {
                e.preventDefault();
            }
        };

        let lastTouchEnd = 0;
        const handleTouchEnd = (e) => {
            const now = new Date().getTime();
            if (now - lastTouchEnd <= 300) {
                e.preventDefault();
            }
            lastTouchEnd = now;
        };

        document.addEventListener('contextmenu', handleContextMenu, { passive: false });
        document.addEventListener('touchstart', handleTouchStart, { passive: false });
        document.addEventListener('touchend', handleTouchEnd, { passive: false });
        
        return () => {
            document.removeEventListener('contextmenu', handleContextMenu);
            document.removeEventListener('touchstart', handleTouchStart);
            document.removeEventListener('touchend', handleTouchEnd);
        };
    }, []);

    useEffect(() => {
        setUnreadNotifs(unreadNotificationsCount);
    }, [unreadNotificationsCount]);

    // Offer countdown ticker for Rider slide-down notifications
    useEffect(() => {
        if (slideDownOffers.length === 0) return;
        const timer = setInterval(() => {
            setSlideDownOffers((prev) =>
                prev
                    .map((o) => ({ ...o, secondsLeft: Math.max(0, (o.secondsLeft || 0) - 1) }))
                    .filter((o) => o.secondsLeft > 0)
            );
        }, 1000);
        return () => clearInterval(timer);
    }, [slideDownOffers.length > 0]);

    const csrf = typeof document !== 'undefined' ? document.querySelector('meta[name="csrf-token"]')?.content || '' : '';

    const fetchRecent = useCallback(async () => {
        if (!user) return;
        try {
            const res = await fetch('/notifications/recent', {
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            if (!res.ok) return;
            const data = await res.json();
            const nextUnread = data.unread_count ?? 0;
            if (prevUnreadRef.current !== null && nextUnread > prevUnreadRef.current) {
                playAlertBeep(0.15);
            }
            prevUnreadRef.current = nextUnread;
            setNotifications(data.notifications || []);
            setUnreadNotifs(nextUnread);
        } catch {
            // ignore
        }
    }, [user?.id, csrf]);

    const fetchChatUnread = useCallback(async () => {
        if (!user) return;
        const endpoint =
            user.role === 'customer'
                ? '/chat/unread-active'
                : user.role === 'rider'
                  ? '/rider/chat/unread-active'
                  : null;
        if (!endpoint) return;
        try {
            const res = await fetch(endpoint, {
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            if (!res.ok) return;
            const data = await res.json();
            setChatUnread(data.unread ?? 0);
        } catch {
            // ignore
        }
    }, [user?.id, user?.role, csrf]);

    const fetchRiderOffersFallback = useCallback(async () => {
        if (!user || user.role !== 'rider' || !user.rider_id || url.startsWith('/rider/dashboard')) return;
        try {
            const res = await fetch('/rider/offers/active', {
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            if (!res.ok) return;
            const data = await res.json();
            const offersList = Array.isArray(data.offers) ? data.offers : [];
            const mapped = offersList.map((o) => ({
                order_id: Number(o.order_id),
                restaurant: o.restaurant || '',
                delivery_address: o.delivery_address || '',
                delivery_fee: parseFloat(o.delivery_fee || 0).toFixed(2),
                items_count: Number(o.items_count) || 0,
                secondsLeft: Math.floor(Number(o.secondsLeft) || 0),
            }));
            const nextIds = mapped.map((o) => o.order_id);
            if (seenSlideOfferIdsRef.current !== null) {
                const hasNew = nextIds.some((id) => !seenSlideOfferIdsRef.current.has(id));
                if (hasNew) playAlertBeep(0.15);
            }
            seenSlideOfferIdsRef.current = new Set(nextIds);
            setSlideDownOffers(mapped);
        } catch {
            // silent
        }
    }, [user?.id, user?.role, user?.rider_id, url, csrf]);

    useVisibilityPolling(
        async () => {
            await Promise.all([fetchRecent(), fetchChatUnread(), fetchRiderOffersFallback()]);
        },
        5000,
        !!user
    );

    // Load notifications + active chat unread + Echo listeners
    useEffect(() => {
        if (!user) return;

        let active = true;
        fetchRecent();
        fetchChatUnread();
        fetchRiderOffersFallback();

        let userChannel = null;
        let riderChannel = null;
        let restaurantChannel = null;

        if (window.Echo) {
            userChannel = window.Echo.private(`user.${user.id}`);
            const onNotif = (e) => {
                setNotifications((prev) => [
                    {
                        id: e.id,
                        title: e.title,
                        body: e.body,
                        url: e.url,
                        icon: e.icon,
                        read: false,
                        created_at: 'just now',
                    },
                    ...prev.slice(0, 9),
                ]);
                setUnreadNotifs((c) => c + 1);
                playAlertBeep();
                fetchChatUnread();
            };
            userChannel.listen('.notification.sent', onNotif);
            userChannel.listen('.notification.new', onNotif);

            if (user.role === 'rider' && user.rider_id) {
                riderChannel = window.Echo.private(`rider.${user.rider_id}`);
                riderChannel.listen('.delivery.offer', async (e) => {
                    const orderId = Number(e.order_id);
                    try {
                        const res = await fetch(`/rider/offers/${orderId}/details`, {
                            headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
                        });
                        if (!res.ok) return;
                        const data = await res.json();
                        if (!data.ok || !active) return;

                        const expiresIn = Math.floor(Number(data.offer.expires_in) || 120);
                        const offer = {
                            order_id: Number(data.offer.order_id),
                            restaurant: data.offer.restaurant || '',
                            delivery_address: data.offer.delivery_address || '',
                            delivery_fee: parseFloat(data.offer.delivery_fee || 0).toFixed(2),
                            items_count: Number(data.offer.items_count) || 0,
                            secondsLeft: expiresIn,
                        };

                        setSlideDownOffers((prev) =>
                            prev.some((o) => o.order_id === offer.order_id) ? prev : [...prev, offer]
                        );
                        playAlertBeep();

                        if ('Notification' in window && Notification.permission === 'granted') {
                            new Notification('New Delivery Offer!', {
                                body: `${offer.restaurant} — ₱${offer.delivery_fee} fee`,
                                icon: '/icon-192.png',
                                tag: `offer-${offer.order_id}`,
                            });
                        }
                    } catch {
                        // silent
                    }
                });
            }

            if (user.role === 'restaurant' && user.restaurant_id) {
                restaurantChannel = window.Echo.private(`restaurant.${user.restaurant_id}`);
                restaurantChannel.listen('.new.order', (e) => {
                    playAlertBeep();
                    if ('Notification' in window && Notification.permission === 'granted') {
                        new Notification('New Order Received!', {
                            body: `${e.customer_name || 'Customer'} — ₱${e.total_amount || 0}`,
                            icon: '/icon-192.png',
                            tag: `order-${e.order_id}`,
                        });
                    }
                    if (window.location.pathname.startsWith('/restaurant/dashboard')) {
                        router.reload({ preserveScroll: true });
                    }
                });
            }
        }

        const handleOutside = (e) => {
            if (notifRef.current && !notifRef.current.contains(e.target)) {
                setNotifOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);

        return () => {
            active = false;
            document.removeEventListener('mousedown', handleOutside);
            if (userChannel && window.Echo) {
                userChannel.stopListening('.notification.sent');
                userChannel.stopListening('.notification.new');
            }
            if (riderChannel && window.Echo) {
                riderChannel.stopListening('.delivery.offer');
            }
            if (restaurantChannel && window.Echo) {
                restaurantChannel.stopListening('.new.order');
            }
        };
    }, [user?.id, user?.role, user?.rider_id, user?.restaurant_id, url]);

    const isActive = (prefix) => url === prefix || url.startsWith(prefix + '/') || url.startsWith(prefix + '?');

    const markAllRead = () => {
        router.post(
            '/notifications/mark-all-read',
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                    setUnreadNotifs(0);
                },
            }
        );
    };

    const dashboardHref =
        user?.role === 'restaurant'
            ? '/restaurant/dashboard'
            : user?.role === 'rider'
              ? '/rider/dashboard'
              : user?.role === 'admin'
                ? '/admin/dashboard'
                : '/restaurants';

    const profileHref =
        user?.role === 'restaurant'
            ? '/restaurant/profile'
            : user?.role === 'admin'
              ? '/admin/profile'
              : '/profile';

    const usesInertiaShell = !user || ['customer', 'rider', 'restaurant'].includes(user.role);

    const LogoInner = () =>
        branding.hasLogo ? (
            <>
                <img
                    src={branding.lightLogoUrl || branding.logoUrl}
                    alt={appName}
                    className="w-auto dark:hidden"
                    style={{ height: `${branding.logoHeightPx || 40}px` }}
                />
                <img
                    src={branding.darkLogoUrl || branding.lightLogoUrl || branding.logoUrl}
                    alt={appName}
                    className="w-auto hidden dark:block"
                    style={{ height: `${branding.logoHeightPx || 40}px` }}
                />
            </>
        ) : (
            <span className="font-semibold text-lg text-gray-900 dark:text-neutral-100">{appName}</span>
        );

    const navLinkCls = (active) =>
        `px-3 py-1.5 rounded-md text-sm transition ${
            active
                ? 'bg-gray-100 dark:bg-dark-850 text-gray-900 dark:text-neutral-100 font-medium'
                : 'text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white'
        }`;

    const mobileLinkCls = (active) =>
        `relative flex flex-col items-center justify-center flex-1 h-full transition ${
            active ? 'text-orange-600 dark:text-orange-400' : 'text-gray-500 dark:text-neutral-400'
        }`;

    return (
        <div className="min-h-screen pb-20 md:pb-0">
            <Head title={title} />

            {/* RIDER GLOBAL SLIDE-DOWN DELIVERY OFFER BANNER */}
            {user?.role === 'rider' && slideDownOffers.length > 0 && (
                <div className="fixed top-0 left-0 right-0 z-[100] pointer-events-none">
                    <div className="space-y-2 px-3 pt-3 max-w-md mx-auto">
                        {slideDownOffers.map((offer) => (
                            <div
                                key={offer.order_id}
                                onClick={() => {
                                    setSlideDownOffers((prev) => prev.filter((o) => o.order_id !== offer.order_id));
                                    router.visit(`/rider/dashboard?offer=${offer.order_id}&focus=1`);
                                }}
                                className="pointer-events-auto bg-white dark:bg-dark-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-dark-700 overflow-hidden cursor-pointer"
                            >
                                <div className="h-1 bg-gradient-to-r from-orange-500 to-orange-400" />
                                <div className="p-3.5 flex items-start gap-3">
                                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center flex-shrink-0 shadow-md">
                                        <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                        </svg>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-semibold text-orange-600 dark:text-orange-400 uppercase tracking-wide">
                                            New Delivery Offer · {offer.secondsLeft}s
                                        </p>
                                        <p className="font-bold text-gray-900 dark:text-neutral-100 text-sm truncate">
                                            {offer.restaurant}
                                        </p>
                                        <p className="text-xs text-gray-600 dark:text-neutral-400 line-clamp-1">
                                            {offer.delivery_address}
                                        </p>
                                        <div className="flex items-center gap-2 mt-1.5 text-[11px]">
                                            <span className="bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-300 px-1.5 py-0.5 rounded font-bold">
                                                ₱{offer.delivery_fee}
                                            </span>
                                            <span className="text-gray-500 dark:text-neutral-400">
                                                {offer.items_count} items
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setSlideDownOffers((prev) => prev.filter((o) => o.order_id !== offer.order_id));
                                        }}
                                        className="w-6 h-6 rounded-full hover:bg-gray-100 dark:hover:bg-dark-850 flex items-center justify-center flex-shrink-0 text-gray-400"
                                        aria-label="Dismiss"
                                    >
                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* TOP NAVBAR */}
            {isOffline && (
                <div className="fixed top-3 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-auto sm:min-w-[320px] z-[120] bg-white dark:bg-dark-800 border border-orange-300 dark:border-orange-800 rounded-2xl shadow-xl px-3.5 py-2.5 flex items-center gap-3 animate-modal-card-in">
                    <img
                        src="/images/no-connection.png"
                        alt="No Connection"
                        className="w-9 h-9 object-contain flex-shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-gray-900 dark:text-neutral-100">No Internet Connection</p>
                        <p className="text-[11px] text-gray-500 dark:text-neutral-400">Check your Wi-Fi or mobile data</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="px-3 py-1.5 rounded-full bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 transition flex-shrink-0"
                    >
                        Retry
                    </button>
                </div>
            )}
            <nav className="bg-white dark:bg-dark-800/95 dark:backdrop-blur-md border-b border-gray-200 dark:border-dark-700 sticky top-0 z-40 transition-colors">
                <div className="max-w-6xl mx-auto px-4">
                    <div className="flex justify-between items-center h-14">
                        <div className="flex items-center gap-6">
                            {usesInertiaShell ? (
                                <Link href={dashboardHref} className="flex items-center gap-2">
                                    <LogoInner />
                                </Link>
                            ) : (
                                <a href={dashboardHref} className="flex items-center gap-2">
                                    <LogoInner />
                                </a>
                            )}

                            {/* CUSTOMER DESKTOP LINKS */}
                            {user?.role === 'customer' && (
                                <div className="hidden md:flex items-center gap-1">
                                    <Link href="/restaurants" className={navLinkCls(isActive('/restaurants'))}>
                                        Restaurants
                                    </Link>
                                    <Link href="/favorites" className={navLinkCls(isActive('/favorites'))}>
                                        Favorites
                                    </Link>
                                    <Link href="/orders" className={navLinkCls(isActive('/orders'))}>
                                        Orders
                                    </Link>
                                    <Link href="/chat" className={`relative inline-flex items-center gap-1.5 ${navLinkCls(isActive('/chat'))}`}>
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                        </svg>
                                        Chat
                                        {chatUnread > 0 && (
                                            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                                                {chatUnread > 99 ? '99+' : chatUnread}
                                            </span>
                                        )}
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => setRadarOpen(true)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-200 dark:border-orange-800/70 hover:bg-orange-100 dark:hover:bg-orange-950/70 transition"
                                    >
                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M4 16v2a2 2 0 002 2h2m8 0h2a2 2 0 002-2v-2" />
                                            <circle cx="12" cy="12" r="3" />
                                        </svg>
                                        Scan Nearby
                                    </button>
                                </div>
                            )}

                            {/* RIDER DESKTOP LINKS (Inertia SPA) */}
                            {user?.role === 'rider' && (
                                <div className="hidden md:flex items-center gap-1">
                                    <Link href="/rider/dashboard" className={navLinkCls(isActive('/rider/dashboard'))}>
                                        Dashboard
                                    </Link>
                                    <Link href="/rider/earnings" className={navLinkCls(isActive('/rider/earnings'))}>
                                        Earnings
                                    </Link>
                                    <Link href="/rider/history" className={navLinkCls(isActive('/rider/history'))}>
                                        History
                                    </Link>
                                    <Link href="/rider/chat" className={`relative inline-flex items-center gap-1.5 ${navLinkCls(isActive('/rider/chat'))}`}>
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                        </svg>
                                        Chat
                                        {chatUnread > 0 && (
                                            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                                                {chatUnread > 99 ? '99+' : chatUnread}
                                            </span>
                                        )}
                                    </Link>
                                </div>
                            )}

                            {/* RESTAURANT DESKTOP LINKS (Inertia SPA) */}
                            {user?.role === 'restaurant' && (
                                <div className="hidden md:flex items-center gap-1">
                                    <Link href="/restaurant/dashboard" className={navLinkCls(isActive('/restaurant/dashboard'))}>
                                        Dashboard
                                    </Link>
                                    <Link href="/restaurant/orders" className={navLinkCls(isActive('/restaurant/orders'))}>
                                        Orders
                                    </Link>
                                    <Link href="/restaurant/menu-items" className={navLinkCls(isActive('/restaurant/menu-items'))}>
                                        Menu
                                    </Link>
                                    <Link href="/restaurant/hours" className={navLinkCls(isActive('/restaurant/hours'))}>
                                        Hours
                                    </Link>
                                    <Link href="/restaurant/reviews" className={navLinkCls(isActive('/restaurant/reviews'))}>
                                        Reviews
                                    </Link>
                                    <Link href="/restaurant/analytics" className={navLinkCls(isActive('/restaurant/analytics'))}>
                                        Analytics
                                    </Link>
                                </div>
                            )}

                            {/* ADMIN DESKTOP LINKS */}
                            {user?.role === 'admin' && (
                                <div className="hidden md:flex items-center gap-1">
                                    <a href="/admin/dashboard" className="px-3 py-1.5 rounded-md text-sm text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white">
                                        Dashboard
                                    </a>
                                    <a href="/admin/accounts" className="px-3 py-1.5 rounded-md text-sm text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white">
                                        Accounts
                                    </a>
                                    <a href="/admin/orders" className="px-3 py-1.5 rounded-md text-sm text-gray-600 dark:text-neutral-400 hover:text-gray-900 dark:hover:text-white">
                                        Orders
                                    </a>
                                </div>
                            )}
                        </div>

                        {/* RIGHT CONTROLS */}
                        {user ? (
                            <div className="flex items-center gap-2">
                                
                                {/* NOTIFICATION BELL */}
                                <div className="relative" ref={notifRef}>
                                    <button
                                        type="button"
                                        onClick={() => setNotifOpen((o) => !o)}
                                        className="relative p-2 text-gray-600 dark:text-neutral-400 hover:text-orange-600 dark:hover:text-orange-500 transition rounded-full hover:bg-gray-100 dark:hover:bg-dark-850"
                                        aria-label="Notifications"
                                    >
                                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                        </svg>
                                        {unreadNotifs > 0 && (
                                            <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                                                {unreadNotifs > 99 ? '99+' : unreadNotifs}
                                            </span>
                                        )}
                                    </button>

                                    {notifOpen && (
                                        <div className="fixed md:absolute left-4 right-4 md:left-auto md:right-0 top-[calc(3.5rem+0.5rem)] md:top-auto md:mt-2 md:w-96 bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 rounded-xl shadow-2xl z-50 overflow-hidden">
                                            <div className="px-4 py-3 border-b border-gray-100 dark:border-dark-700 flex justify-between items-center bg-gray-50 dark:bg-dark-850">
                                                <span className="text-sm font-semibold text-gray-900 dark:text-neutral-100">
                                                    Notifications
                                                </span>
                                                {unreadNotifs > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={markAllRead}
                                                        className="text-xs text-orange-600 dark:text-orange-400 hover:underline"
                                                    >
                                                        Mark all read
                                                    </button>
                                                )}
                                            </div>

                                            <div className="max-h-[70vh] overflow-y-auto">
                                                {notifications.length === 0 ? (
                                                    <div className="py-12 text-center">
                                                        <p className="text-sm text-gray-500 dark:text-neutral-400">
                                                            No notifications yet
                                                        </p>
                                                    </div>
                                                ) : (
                                                    notifications.map((n) => (
                                                        <Link
                                                            key={n.id}
                                                            href={`/notifications/${n.id}/read`}
                                                            onClick={() => setNotifOpen(false)}
                                                            className={`flex gap-3 px-4 py-3 border-b border-gray-100 dark:border-dark-700 last:border-0 hover:bg-gray-50 dark:hover:bg-dark-850 transition ${
                                                                n.read
                                                                    ? 'bg-white dark:bg-dark-800'
                                                                    : 'bg-orange-50 dark:bg-orange-950/20'
                                                            }`}
                                                        >
                                                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-orange-100 dark:bg-orange-900/40 flex items-center justify-center">
                                                                <NotificationIcon icon={n.icon} size="sm" />
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <p className="text-sm font-medium text-gray-900 dark:text-neutral-100 line-clamp-1">
                                                                    {n.title}
                                                                </p>
                                                                <p className="text-xs text-gray-600 dark:text-neutral-400 line-clamp-2 mt-0.5">
                                                                    {n.body}
                                                                </p>
                                                                <p className="text-xs text-gray-400 dark:text-neutral-500 mt-1">
                                                                    {n.created_at}
                                                                </p>
                                                            </div>
                                                            {!n.read && (
                                                                <span className="flex-shrink-0 w-2 h-2 rounded-full bg-orange-500 mt-2" />
                                                            )}
                                                        </Link>
                                                    ))
                                                )}
                                            </div>

                                            <div className="px-4 py-2 border-t border-gray-100 dark:border-dark-700 bg-gray-50 dark:bg-dark-850">
                                                <Link
                                                    href="/notifications"
                                                    onClick={() => setNotifOpen(false)}
                                                    className="block text-center text-xs text-orange-600 dark:text-orange-400 hover:underline py-1"
                                                >
                                                    View all notifications
                                                </Link>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* PROFILE AVATAR */}
                                {usesInertiaShell ? (
                                    <Link
                                        href={profileHref}
                                        className={`flex items-center gap-2 px-2 py-1.5 rounded-lg transition ${
                                            isActive(profileHref)
                                                ? 'bg-gray-100 dark:bg-dark-850'
                                                : 'hover:bg-gray-100 dark:hover:bg-dark-850'
                                        }`}
                                    >
                                        <div className="relative">
                                            {user.avatar_url ? (
                                                <img
                                                    src={user.avatar_url}
                                                    alt={user.name}
                                                    className="w-8 h-8 rounded-full object-cover"
                                                />
                                            ) : (
                                                <div
                                                    className={`w-8 h-8 rounded-full ${user.avatar_color || 'bg-orange-500'} flex items-center justify-center text-white text-xs font-bold`}
                                                >
                                                    {user.initials}
                                                </div>
                                            )}
                                            {user.is_online && (
                                                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 border-2 border-white dark:border-dark-800 rounded-full" />
                                            )}
                                        </div>
                                        <span className="hidden md:inline text-sm font-medium text-gray-700 dark:text-neutral-300">
                                            {user.name}
                                        </span>
                                    </Link>
                                ) : (
                                    <a
                                        href={profileHref}
                                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-dark-850 transition"
                                    >
                                        <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center text-white text-xs font-bold">
                                            {user.initials}
                                        </div>
                                        <span className="hidden md:inline text-sm font-medium text-gray-700 dark:text-neutral-300">
                                            {user.name}
                                        </span>
                                    </a>
                                )}
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 flex-shrink-0">
                                <Link
                                    href="/restaurants"
                                    className={`hidden sm:inline-flex whitespace-nowrap flex-shrink-0 px-3 py-1.5 rounded-md text-sm transition ${
                                        isActive('/restaurants')
                                            ? 'bg-gray-100 text-gray-900 font-medium'
                                            : 'text-gray-600 hover:text-gray-900'
                                    }`}
                                >
                                    Restaurants
                                </Link>
                                <Link
                                    href="/login"
                                    className="whitespace-nowrap flex-shrink-0 px-4 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition"
                                >
                                    Sign In
                                </Link>
                                <Link
                                    href="/register"
                                    className="whitespace-nowrap flex-shrink-0 px-4 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-orange-500 to-orange-600 text-white hover:from-orange-600 hover:to-orange-700 shadow-md transition"
                                >
                                    Sign Up
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </nav>

            {/* MAIN CONTENT */}
            <main className="max-w-6xl mx-auto px-4 py-6 md:py-8">
                {flash.success && (
                    <div className="mb-4 p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 rounded-lg text-sm">
                        {flash.success}
                    </div>
                )}
                {flash.error && (
                    <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 rounded-lg text-sm">
                        {flash.error}
                    </div>
                )}
                {children}
            </main>

            {/* FLOATING SCAN BUBBLE TUCKED BEHIND TOP OF MOBILE NAVBAR SO ORDERS STAYS UNOBSTRUCTED */}
            {user?.role === 'customer' && (
                <button
                    type="button"
                    onClick={() => setRadarOpen(true)}
                    aria-label="Scan Nearby Stores"
                    title="Scan Nearby Stores"
                    className="md:hidden fixed bottom-[32px] left-1/2 -translate-x-1/2 z-30 flex items-start justify-center pt-2 w-16 h-16 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-[0_-4px_18px_rgba(234,88,12,0.35)] border-[3px] border-white dark:border-dark-800 hover:scale-105 active:scale-95 transition"
                >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M4 16v2a2 2 0 002 2h2m8 0h2a2 2 0 002-2v-2" />
                        <circle cx="12" cy="12" r="3" />
                    </svg>
                </button>
            )}

            {/* MOBILE BOTTOM NAVIGATION — CUSTOMER */}
            {user?.role === 'customer' && (
                <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-dark-800 border-t border-gray-200 dark:border-dark-700 z-40 transition-colors">
                    <div className="flex justify-around items-center h-16">
                        <Link href="/restaurants" className={mobileLinkCls(isActive('/restaurants'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Home</span>
                        </Link>
                        <Link href="/favorites" className={mobileLinkCls(isActive('/favorites'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Favorites</span>
                        </Link>
                        <Link href="/orders" className={mobileLinkCls(isActive('/orders'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Orders</span>
                        </Link>
                        <Link href="/chat" className={mobileLinkCls(isActive('/chat'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Chat</span>
                            {chatUnread > 0 && (
                                <span className="absolute top-1 right-1/4 bg-red-500 text-white text-[9px] font-bold rounded-full min-w-[16px] h-[16px] flex items-center justify-center px-1">
                                    {chatUnread > 99 ? '99+' : chatUnread}
                                </span>
                            )}
                        </Link>
                        <Link href="/profile" className={mobileLinkCls(isActive('/profile'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Profile</span>
                        </Link>
                    </div>
                </nav>
            )}

            {/* MOBILE BOTTOM NAVIGATION — RIDER */}
            {user?.role === 'rider' && (
                <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-dark-800/95 dark:backdrop-blur-md border-t border-gray-200 dark:border-dark-700 z-40 transition-colors">
                    <div className="flex justify-around items-center h-16">
                        <Link href="/rider/dashboard" className={mobileLinkCls(isActive('/rider/dashboard'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Home</span>
                        </Link>
                        <Link href="/rider/chat" className={mobileLinkCls(isActive('/rider/chat'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Chat</span>
                            {chatUnread > 0 && (
                                <span className="absolute top-1 right-1/4 bg-red-500 text-white text-[9px] font-bold rounded-full min-w-[16px] h-[16px] flex items-center justify-center px-1">
                                    {chatUnread > 99 ? '99+' : chatUnread}
                                </span>
                            )}
                        </Link>
                        <Link href="/rider/earnings" className={mobileLinkCls(isActive('/rider/earnings'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Earnings</span>
                        </Link>
                        <Link href="/rider/history" className={mobileLinkCls(isActive('/rider/history'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">History</span>
                        </Link>
                        <Link href="/profile" className={mobileLinkCls(isActive('/profile'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Profile</span>
                        </Link>
                    </div>
                </nav>
            )}

            {/* MOBILE BOTTOM NAVIGATION — RESTAURANT */}
            {user?.role === 'restaurant' && (
                <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-dark-800/95 dark:backdrop-blur-md border-t border-gray-200 dark:border-dark-700 z-40 transition-colors">
                    <div className="flex justify-around items-center h-16">
                        <Link href="/restaurant/dashboard" className={mobileLinkCls(isActive('/restaurant/dashboard'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Home</span>
                        </Link>
                        <Link href="/restaurant/orders" className={mobileLinkCls(isActive('/restaurant/orders'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Orders</span>
                        </Link>
                        <Link href="/restaurant/menu-items" className={mobileLinkCls(isActive('/restaurant/menu-items'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Menu</span>
                        </Link>
                        <Link href="/restaurant/reviews" className={mobileLinkCls(isActive('/restaurant/reviews'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Reviews</span>
                        </Link>
                        <Link href="/restaurant/analytics" className={mobileLinkCls(isActive('/restaurant/analytics'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Analytics</span>
                        </Link>
                        <Link href="/restaurant/profile" className={mobileLinkCls(isActive('/restaurant/profile'))}>
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            <span className="text-[10px] mt-0.5 font-medium">Profile</span>
                        </Link>
                    </div>
                </nav>
            )}

            {/* FLOATING CUSTOMER AI ASSISTANT */}
            {user?.role === 'customer' && <AiBubble />}

            {/* SCAN NEARBY STORES RADAR MODAL (REGISTERED CUSTOMERS ONLY) */}
            {user?.role === 'customer' && (
                <NearbyRadarModal isOpen={radarOpen} onClose={handleCloseRadar} />
            )}

            {/* FLOATING APK DOWNLOAD CTA (AUTO-HIDDEN INSIDE WRAPPER / PWA, HIDES ON SCROLL DOWN) */}
            <FloatingAppDownload hasBottomNav={Boolean(user && ['customer', 'rider', 'restaurant'].includes(user.role))} />
        </div>
    );
}