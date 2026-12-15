import { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { playAlertBeep, useInertiaPolling } from '../../utils/polling';

const STATUS_BADGE = {
    received: 'bg-orange-500 text-white',
    confirmed: 'bg-orange-500 text-white',
    preparing: 'bg-orange-500 text-white',
    ready_for_pickup: 'bg-orange-500 text-white',
    finding_rider: 'bg-zinc-800 dark:bg-zinc-200 text-orange-500 dark:text-orange-600',
    rider_assigned: 'bg-zinc-800 dark:bg-zinc-200 text-orange-500 dark:text-orange-600',
    picked_up: 'bg-orange-500 text-white',
    out_for_delivery: 'bg-orange-500 text-white',
};

const REJECTION_REASONS = [
    'Out of stock',
    'Too busy at the moment',
    'Closing soon',
    'Cannot deliver to this area',
    'Other',
];

export default function Dashboard({ restaurant, orders = [], ratingStats = {} }) {
    const { branding = {} } = usePage().props;

    const [newOrderIds, setNewOrderIds] = useState([]);
    const [rejectingId, setRejectingId] = useState(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [customRejectionNote, setCustomRejectionNote] = useState('');

    // External order form state
    const [showExternal, setShowExternal] = useState(false);
    const [extCustomer, setExtCustomer] = useState('');
    const [extCost, setExtCost] = useState('');
    const [extAddress, setExtAddress] = useState('');
    const [extLat, setExtLat] = useState('');
    const [extLng, setExtLng] = useState('');
    const [locating, setLocating] = useState(false);
    const [geocoding, setGeocoding] = useState(false);
    const [submittingExt, setSubmittingExt] = useState(false);
    const geocodeTimerRef = useRef(null);
    const seenOrderIdsRef = useRef(null);

    const playBeep = () => playAlertBeep(0.25);

    useInertiaPolling(
        ['orders', 'ratingStats', 'restaurant'],
        4000,
        !!restaurant?.id && rejectingId === null && !submittingExt
    );

    useEffect(() => {
        const currentIds = orders.map((o) => Number(o.id));
        if (seenOrderIdsRef.current === null) {
            seenOrderIdsRef.current = new Set(currentIds);
            return;
        }
        const newlyAdded = currentIds.filter((id) => !seenOrderIdsRef.current.has(id));
        if (newlyAdded.length > 0) {
            setNewOrderIds((prev) => Array.from(new Set([...prev, ...newlyAdded])));
            playBeep();
        }
        seenOrderIdsRef.current = new Set(currentIds);
    }, [orders]);

    useEffect(() => {
        if (!restaurant?.id || !window.Echo) return;
        const channel = window.Echo.private(`restaurant.${restaurant.id}`);

        channel
            .listen('.new.order', (e) => {
                const orderId = Number(e.order_id);
                setNewOrderIds((prev) => (prev.includes(orderId) ? prev : [...prev, orderId]));
                playBeep();
                router.reload({ preserveScroll: true });
            })
            .listen('.order.rider.assigned', (e) => {
                const orderId = Number(e.order_id);
                setNewOrderIds((prev) => (prev.includes(orderId) ? prev : [...prev, orderId]));
                playBeep();
                router.reload({ preserveScroll: true });
            });

        return () => {
            channel.stopListening('.new.order');
            channel.stopListening('.order.rider.assigned');
        };
    }, [restaurant?.id]);

    const scrollToOrder = (id) => {
        document.getElementById(`order-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    const toggleOpen = () => {
        router.post('/restaurant/toggle-open', {}, { preserveScroll: true });
    };

    const postOrderAction = (orderId, action) => {
        router.post(`/restaurant/orders/${orderId}/${action}`, {}, { preserveScroll: true });
    };

    const submitReject = (e, orderId) => {
        e.preventDefault();
        if (!rejectionReason) return;
        const note = customRejectionNote.trim();
        if (rejectionReason === 'Other' && !note) return;

        const finalReason =
            rejectionReason === 'Other'
                ? note
                : note
                    ? `${rejectionReason} — ${note}`
                    : rejectionReason;

        router.post(
            `/restaurant/orders/${orderId}/reject`,
            { rejection_reason: finalReason },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setRejectingId(null);
                    setRejectionReason('');
                    setCustomRejectionNote('');
                },
            }
        );
    };

    const handleAddressChange = (val) => {
        setExtAddress(val);
        setExtLat('');
        setExtLng('');
        clearTimeout(geocodeTimerRef.current);

        if (val.trim().length < 5) return;

        geocodeTimerRef.current = setTimeout(async () => {
            setGeocoding(true);
            try {
                const town = branding.townAddress || 'Cagayan de Oro';
                const query = `${val}, ${town}, Philippines`;
                const res = await fetch(
                    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1&countrycodes=ph`,
                    { headers: { 'Accept-Language': 'en' } }
                );
                const data = await res.json();
                if (Array.isArray(data) && data.length > 0) {
                    setExtLat(String(data[0].lat));
                    setExtLng(String(data[0].lon));
                }
            } catch {
                // ignore
            } finally {
                setGeocoding(false);
            }
        }, 700);
    };

    const useCurrentLocation = () => {
        if (!navigator.geolocation) {
            alert('Geolocation not supported.');
            return;
        }
        setLocating(true);
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const lat = pos.coords.latitude;
                const lng = pos.coords.longitude;
                setExtLat(String(lat));
                setExtLng(String(lng));
                try {
                    const res = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
                        { headers: { 'Accept-Language': 'en' } }
                    );
                    const data = await res.json();
                    if (data?.display_name) {
                        setExtAddress(data.display_name);
                    }
                } catch {
                    setExtAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
                } finally {
                    setLocating(false);
                }
            },
            () => {
                alert('Could not get your location.');
                setLocating(false);
            }
        );
    };

    const submitExternalOrder = (e) => {
        e.preventDefault();
        if (!extLat || !extLng || submittingExt) return;
        setSubmittingExt(true);
        router.post(
            '/restaurant/orders/external',
            {
                customer_name: extCustomer,
                food_cost: extCost,
                delivery_address: extAddress,
                delivery_lat: extLat,
                delivery_lng: extLng,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowExternal(false);
                    setExtCustomer('');
                    setExtCost('');
                    setExtAddress('');
                    setExtLat('');
                    setExtLng('');
                },
                onFinish: () => setSubmittingExt(false),
            }
        );
    };

    return (
        <AppLayout title={`${restaurant.name} — Dashboard`}>
            <div className="max-w-4xl mx-auto space-y-5">
                {/* NEW ORDER STICKY BANNER */}
                {newOrderIds.length > 0 && (
                    <div className="fixed top-20 left-0 right-0 z-[60] px-4 pointer-events-none">
                        <div className="max-w-4xl mx-auto pointer-events-auto">
                            <div className="bg-orange-500 rounded-lg shadow-lg p-4 flex items-center gap-3 text-white">
                                <div className="flex-1 min-w-0">
                                    <p className="font-bold text-sm">
                                        {newOrderIds.length} New Order{newOrderIds.length > 1 ? 's' : ''}
                                    </p>
                                    <p className="text-xs text-white/80">Click to view</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => scrollToOrder(newOrderIds[0])}
                                    className="bg-white text-orange-600 px-4 py-2 rounded-lg font-semibold text-sm hover:bg-orange-50 transition"
                                >
                                    View
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setNewOrderIds([])}
                                    className="w-8 h-8 rounded-full hover:bg-white/20 flex items-center justify-center"
                                >
                                    ✕
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* HERO HEADER */}
                <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                    <div className="relative h-32 overflow-hidden">
                        {restaurant.cover_image_url ? (
                            <>
                                <img
                                    src={restaurant.cover_image_url}
                                    alt={restaurant.name}
                                    className="absolute inset-0 w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
                            </>
                        ) : (
                            <div className="absolute inset-0 bg-gradient-to-br from-orange-500 to-orange-600" />
                        )}

                        <div className="absolute top-4 right-4 z-10 flex items-center gap-2 bg-white/95 dark:bg-zinc-900/95 backdrop-blur rounded-full px-3 py-1.5 shadow-md border border-zinc-200 dark:border-zinc-800">
                            <span
                                className={`w-2 h-2 rounded-full ${
                                    restaurant.is_open ? 'bg-orange-500 animate-pulse' : 'bg-zinc-400'
                                }`}
                            />
                            <span
                                className={`text-xs font-bold uppercase tracking-wide ${
                                    restaurant.is_open
                                        ? 'text-orange-600 dark:text-orange-500'
                                        : 'text-zinc-700 dark:text-zinc-300'
                                }`}
                            >
                                {restaurant.is_open ? 'Open' : 'Closed'}
                            </span>
                        </div>
                    </div>

                    <div className="relative z-10 px-5 -mt-12">
                        <div className="flex items-end gap-4 mb-4">
                            <div className="w-24 h-24 rounded-lg bg-white dark:bg-zinc-900 border-4 border-white dark:border-zinc-900 shadow-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                                {restaurant.profile_image_url ? (
                                    <img
                                        src={restaurant.profile_image_url}
                                        alt={restaurant.name}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <div className="w-full h-full bg-orange-500 flex items-center justify-center text-white">
                                        <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                                        </svg>
                                    </div>
                                )}
                            </div>

                            <div className="flex-1 pb-1 min-w-0">
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 uppercase font-medium">
                                    Restaurant
                                </p>
                                <h1 className="text-2xl font-bold text-zinc-900 dark:text-white leading-tight truncate">
                                    {restaurant.name}
                                </h1>
                                {restaurant.display_badge && (
                                    <span className="inline-block mt-1 text-[10px] px-2.5 py-1 rounded-lg bg-orange-500 text-white font-bold uppercase tracking-wider">
                                        {restaurant.display_badge}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pb-5 border-t border-zinc-100 dark:border-zinc-800 pt-5">
                            <div>
                                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">Pending</p>
                                <div className="flex items-center gap-2 mt-1">
                                    <p className="text-xl font-bold text-zinc-900 dark:text-white">
                                        {ratingStats.pending ?? 0}
                                    </p>
                                    {(ratingStats.pending ?? 0) > 0 && (
                                        <span className="text-[10px] text-orange-500 font-bold uppercase">
                                            ● Action
                                        </span>
                                    )}
                                </div>
                            </div>
                            <div className="md:border-l border-zinc-100 dark:border-zinc-800 md:pl-3">
                                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">Today&apos;s Orders</p>
                                <p className="text-xl font-bold text-zinc-900 dark:text-white mt-1">
                                    {ratingStats.today_orders ?? 0}
                                </p>
                            </div>
                            <div className="md:border-l border-zinc-100 dark:border-zinc-800 md:pl-3">
                                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">Today&apos;s Sales</p>
                                <p className="text-xl font-bold text-orange-500 mt-1">
                                    ₱{Number(ratingStats.today_sales ?? 0).toFixed(0)}
                                </p>
                            </div>
                            <div className="md:border-l border-zinc-100 dark:border-zinc-800 md:pl-3">
                                <p className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-medium">Rating</p>
                                <p className="text-xl font-bold text-zinc-900 dark:text-white mt-1">
                                    {ratingStats.avg ? (
                                        <>
                                            {ratingStats.avg}{' '}
                                            <span className="text-orange-500">★</span>{' '}
                                            <span className="text-xs text-zinc-400">({ratingStats.total})</span>
                                        </>
                                    ) : (
                                        <span className="text-sm text-zinc-400 font-medium">No ratings</span>
                                    )}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* QUICK ACTIONS */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <button
                        type="button"
                        onClick={toggleOpen}
                        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 hover:shadow-md transition text-left"
                    >
                        <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 text-white ${
                                restaurant.is_open ? 'bg-zinc-800 dark:bg-zinc-200 dark:text-zinc-900' : 'bg-orange-500'
                            }`}
                        >
                            {restaurant.is_open ? '✕' : '✓'}
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">{restaurant.is_open ? 'Close' : 'Open'}</p>
                        <p className="text-sm font-bold text-zinc-900 dark:text-white">
                            {restaurant.is_open ? 'Close Restaurant' : 'Open Restaurant'}
                        </p>
                    </button>

                    <Link
                        href="/restaurant/orders"
                        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 hover:shadow-md transition"
                    >
                        <div className="w-10 h-10 rounded-full bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900 flex items-center justify-center mb-2">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                            </svg>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">View</p>
                        <p className="text-sm font-bold text-zinc-900 dark:text-white">Order History</p>
                    </Link>

                    <Link
                        href="/restaurant/menu-items"
                        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 hover:shadow-md transition"
                    >
                        <div className="w-10 h-10 rounded-full bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900 flex items-center justify-center mb-2">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">Manage</p>
                        <p className="text-sm font-bold text-zinc-900 dark:text-white">Menu Items</p>
                    </Link>

                    <Link
                        href="/restaurant/analytics"
                        className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-5 hover:shadow-md transition"
                    >
                        <div className="w-10 h-10 rounded-full bg-orange-500 text-white flex items-center justify-center mb-2">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                            </svg>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">View</p>
                        <p className="text-sm font-bold text-zinc-900 dark:text-white">Analytics</p>
                    </Link>
                </div>

                {/* ACTIVE ORDERS */}
                <div>
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                            Active Orders
                            {orders.length > 0 && (
                                <span className="bg-orange-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                                    {orders.length}
                                </span>
                            )}
                        </h2>
                        <Link
                            href="/restaurant/orders"
                            className="text-xs text-orange-500 hover:text-orange-600 font-semibold"
                        >
                            View History →
                        </Link>
                    </div>

                    {orders.length === 0 ? (
                        <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-12 text-center">
                            <h3 className="font-semibold text-zinc-900 dark:text-white mb-1">No active orders</h3>
                            <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-4">
                                New customer orders will appear here.
                            </p>
                            <Link
                                href="/restaurant/orders"
                                className="inline-flex items-center gap-2 bg-orange-500 text-white px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                            >
                                View Order History
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {orders.map((order) => {
                                const headerCls =
                                    STATUS_BADGE[order.status] ||
                                    'bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900';
                                const highlighted = newOrderIds.includes(order.id);

                                return (
                                    <div
                                        key={order.id}
                                        id={`order-${order.id}`}
                                        className={`bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden transition-all ${
                                            highlighted ? 'ring-2 ring-orange-500 ring-offset-2' : ''
                                        }`}
                                    >
                                        <div className={`px-5 py-3 flex items-center justify-between ${order.has_delivery_issue ? 'bg-red-600 text-white' : headerCls}`}>
                                            <div>
                                                <p className="font-bold text-sm">Order #{order.id}</p>
                                                <p className="text-xs opacity-80 font-semibold uppercase tracking-wide">
                                                    {order.has_delivery_issue
                                                        ? 'Not Received Reported'
                                                        : order.status.replace(/_/g, ' ')}
                                                </p>
                                            </div>
                                            <p className="text-xs opacity-75">{order.created_at_human}</p>
                                        </div>

                                        <div className="p-5 space-y-3">
                                            {order.has_delivery_issue && (
                                                <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-700 dark:text-red-300 space-y-1">
                                                    <p className="font-bold uppercase tracking-wide">
                                                        Customer reported order did not arrive ({order.delivery_issue_reported_at_human})
                                                    </p>
                                                    {order.delivery_issue_reason && (
                                                        <p>Reason: {order.delivery_issue_reason}</p>
                                                    )}
                                                </div>
                                            )}
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                                                        <span className="font-bold text-zinc-900 dark:text-white">
                                                            {order.items_count}
                                                        </span>{' '}
                                                        {order.items_count === 1 ? 'item' : 'items'}
                                                    </p>
                                                    <p className="text-lg font-bold text-orange-500">
                                                        ₱{Number(order.total_amount).toFixed(2)}
                                                    </p>
                                                </div>
                                                {order.is_external_order && (
                                                    <span className="text-[10px] bg-zinc-800 text-white px-2.5 py-1 rounded-lg font-semibold uppercase">
                                                        External
                                                    </span>
                                                )}
                                            </div>

                                            {order.customer_name && (
                                                <p className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                                                    <svg className="w-4 h-4 text-zinc-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                                    </svg>
                                                    <span>{order.customer_name}</span>
                                                </p>
                                            )}

                                            <p className="flex items-start gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                                                <svg className="w-4 h-4 text-zinc-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                </svg>
                                                <span>{order.delivery_address}</span>
                                            </p>

                                            {order.rider_name && (
                                                <div className="p-3 bg-orange-50 dark:bg-orange-950/30 rounded-lg border border-orange-200 dark:border-orange-800 flex items-center gap-2.5">
                                                    <span className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center flex-shrink-0">
                                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1" />
                                                        </svg>
                                                    </span>
                                                    <div>
                                                        <p className="text-sm font-bold text-zinc-900 dark:text-white">
                                                            Rider: {order.rider_name}
                                                        </p>
                                                        <p className="text-xs text-zinc-600 dark:text-zinc-400">
                                                            {order.restaurant_marked_ready_at
                                                                ? `Ready for pickup — ${order.restaurant_marked_ready_at}`
                                                                : 'Waiting for restaurant to mark ready'}
                                                        </p>
                                                    </div>
                                                </div>
                                            )}

                                            {order.verified_pickup_at && (
                                                <div className="p-3 bg-orange-50 dark:bg-orange-950/30 rounded-lg border border-orange-200 dark:border-orange-800 text-xs text-orange-900 dark:text-orange-200">
                                                    <strong className="text-zinc-900 dark:text-white">
                                                        ✓ Picked up by rider:
                                                    </strong>{' '}
                                                    {order.verified_pickup_at}
                                                </div>
                                            )}

                                            {/* ACTION BUTTONS */}
                                            {order.status === 'received' && (
                                                <div className="pt-2 flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => postOrderAction(order.id, 'confirm')}
                                                        className="flex-1 sm:flex-none bg-orange-500 text-white px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                                                    >
                                                        Confirm Order
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setRejectingId(rejectingId === order.id ? null : order.id);
                                                            setRejectionReason('');
                                                        }}
                                                        className="flex-1 sm:flex-none bg-zinc-800 dark:bg-zinc-200 text-white dark:text-zinc-900 px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-zinc-700 transition"
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                            )}

                                            {order.status === 'confirmed' && (
                                                <button
                                                    type="button"
                                                    onClick={() => postOrderAction(order.id, 'ready')}
                                                    className="w-full bg-orange-500 text-white px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                                                >
                                                    Start Preparing
                                                </button>
                                            )}

                                            {order.status === 'preparing' && (
                                                <button
                                                    type="button"
                                                    onClick={() => postOrderAction(order.id, 'mark-ready')}
                                                    className="w-full bg-orange-500 text-white px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                                                >
                                                    Mark as Ready — Notify Riders
                                                </button>
                                            )}

                                            {order.status === 'rider_assigned' &&
                                                !order.restaurant_marked_ready_at && (
                                                    <button
                                                        type="button"
                                                        onClick={() => postOrderAction(order.id, 'mark-ready')}
                                                        className="w-full bg-orange-500 text-white px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                                                    >
                                                        Ready — Notify Rider
                                                    </button>
                                                )}

                                            {order.status === 'rider_assigned' && order.restaurant_marked_ready_at && (
                                                <div className="p-3 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 rounded-lg text-xs font-medium text-orange-900 dark:text-orange-200">
                                                    ✓ <strong>Ready.</strong> Waiting for rider to pick up.
                                                </div>
                                            )}

                                            {rejectingId === order.id && (
                                                <form
                                                    onSubmit={(e) => submitReject(e, order.id)}
                                                    className="mt-3 p-4 bg-zinc-50 dark:bg-zinc-800 border-l-4 border-orange-500 rounded-lg space-y-3"
                                                >
                                                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                                                        Reason for rejection (visible to customer)
                                                    </label>
                                                    <select
                                                        value={rejectionReason}
                                                        onChange={(e) => setRejectionReason(e.target.value)}
                                                        required
                                                        className="w-full border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white rounded-lg px-3 py-2 text-sm"
                                                    >
                                                        <option value="">Select a reason...</option>
                                                        {REJECTION_REASONS.map((reason) => (
                                                            <option key={reason} value={reason}>
                                                                {reason}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    {rejectionReason && (
                                                        <input
                                                            type="text"
                                                            value={customRejectionNote}
                                                            onChange={(e) => setCustomRejectionNote(e.target.value)}
                                                            required={rejectionReason === 'Other'}
                                                            maxLength={350}
                                                            placeholder={
                                                                rejectionReason === 'Other'
                                                                    ? 'Please explain why the order was rejected...'
                                                                    : 'Optional note for customer (e.g. which item is sold out)...'
                                                            }
                                                            className="w-full border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white rounded-lg px-3 py-2 text-sm"
                                                        />
                                                    )}
                                                    <button
                                                        type="submit"
                                                        className="bg-orange-500 text-white px-5 py-2 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                                                    >
                                                        Confirm Rejection
                                                    </button>
                                                </form>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* ADD EXTERNAL ORDER */}
                <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5">
                    <div className="flex items-center justify-between gap-3">
                        <div>
                            <p className="font-bold text-zinc-900 dark:text-white">Add External Order</p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                For phone or walk-in customers
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowExternal((v) => !v)}
                            className="bg-orange-500 text-white px-5 py-2.5 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                        >
                            {showExternal ? 'Cancel' : 'New Order'}
                        </button>
                    </div>

                    {showExternal && (
                        <form
                            onSubmit={submitExternalOrder}
                            className="mt-5 pt-5 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-1 md:grid-cols-2 gap-4"
                        >
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                                    Customer Name
                                </label>
                                <input
                                    type="text"
                                    value={extCustomer}
                                    onChange={(e) => setExtCustomer(e.target.value)}
                                    placeholder="Juan Dela Cruz"
                                    required
                                    className="w-full border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 rounded-lg px-3 py-2.5 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                                    Food Cost (₱)
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={extCost}
                                    onChange={(e) => setExtCost(e.target.value)}
                                    placeholder="0.00"
                                    required
                                    className="w-full border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 rounded-lg px-3 py-2.5 text-sm"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                                    Delivery Address
                                </label>
                                <textarea
                                    rows={2}
                                    value={extAddress}
                                    onChange={(e) => handleAddressChange(e.target.value)}
                                    placeholder="Street, barangay, city"
                                    required
                                    className="w-full border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 rounded-lg px-3 py-2.5 text-sm"
                                />
                            </div>
                            <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                                <button
                                    type="button"
                                    onClick={useCurrentLocation}
                                    disabled={locating}
                                    className="inline-flex items-center gap-1.5 text-sm text-orange-500 hover:text-orange-600 font-medium disabled:opacity-50"
                                >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                    <span>{locating ? 'Getting location...' : 'Use my current location'}</span>
                                </button>
                                {geocoding && <span className="text-xs text-zinc-500 dark:text-zinc-400">Looking up address...</span>}
                                {!geocoding && extLat && extLng && (
                                    <span className="text-xs text-orange-500 font-medium">✓ Location set</span>
                                )}
                            </div>
                            <div className="md:col-span-2">
                                <button
                                    type="submit"
                                    disabled={!extLat || !extLng || submittingExt}
                                    className="bg-orange-500 text-white px-8 py-3 rounded-lg font-medium text-sm hover:bg-orange-600 transition disabled:opacity-40"
                                >
                                    + Create &amp; Find Rider
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
