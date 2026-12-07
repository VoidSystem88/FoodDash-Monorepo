import { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import FloatingRiderMap from '../../Components/FloatingRiderMap';
import { ForwardPill } from '../../Components/NavArrow';
import { playAlertBeep, useInertiaPolling, useVisibilityPolling } from '../../utils/polling';

const STAGES = ['rider_assigned', 'preparing', 'ready_for_pickup', 'picked_up', 'out_for_delivery'];
const STAGE_LABELS = ['Assigned', 'Preparing', 'Ready', 'Picked Up', 'Delivering'];

export default function Dashboard({
    rider,
    currentOrder = null,
    readyOrders = [],
    completedToday = 0,
    earningsToday = 0,
}) {
    const { auth = {} } = usePage().props;
    const user = auth?.user;

    const [online, setOnline] = useState(!!rider.is_online);
    useEffect(() => {
        setOnline(!!rider.is_online);
    }, [rider?.is_online]);
    const [toggling, setToggling] = useState(false);
    const [offers, setOffers] = useState([]);
    const [processingOrderId, setProcessingOrderId] = useState(null);
    const [error, setError] = useState('');
    const locTimerRef = useRef(null);
    const seenOfferIdsRef = useRef(null);
    const prevOrderRef = useRef({ id: currentOrder?.id ?? null, status: currentOrder?.status ?? null });
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content || '';

    const playBeep = () => playAlertBeep(0.25);

    const loadOffer = async (orderId) => {
        try {
            const res = await fetch(`/rider/offers/${orderId}/details`, {
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            if (!res.ok) return;
            const data = await res.json();
            if (!data.ok) return;

            const expiresIn = Math.floor(Number(data.offer.expires_in) || 120);
            const next = {
                order_id: Number(data.offer.order_id),
                expires_in: expiresIn,
                secondsLeft: expiresIn,
                restaurant: data.offer.restaurant || '',
                restaurant_address: data.offer.restaurant_address || '',
                delivery_address: data.offer.delivery_address || '',
                food_cost: parseFloat(data.offer.food_cost || 0).toFixed(2),
                delivery_fee: parseFloat(data.offer.delivery_fee || 0).toFixed(2),
                items_count: Number(data.offer.items_count) || 0,
            };

            setOffers((prev) => (prev.some((o) => o.order_id === next.order_id) ? prev : [...prev, next]));
            playBeep();
        } catch {
            // silent
        }
    };

    const loadExistingOffers = async () => {
        try {
            const res = await fetch('/rider/offers/active', {
                headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            if (!res.ok) return;
            const data = await res.json();
            if (Array.isArray(data.offers)) {
                const mapped = data.offers.map((o) => ({
                    ...o,
                    food_cost: parseFloat(o.food_cost || 0).toFixed(2),
                    delivery_fee: parseFloat(o.delivery_fee || 0).toFixed(2),
                    secondsLeft: Math.floor(Number(o.secondsLeft) || 0),
                    expires_in: Math.floor(Number(o.expires_in) || 120),
                }));
                const nextIds = mapped.map((o) => Number(o.order_id));
                if (seenOfferIdsRef.current !== null) {
                    const hasNew = nextIds.some((id) => !seenOfferIdsRef.current.has(id));
                    if (hasNew) playBeep();
                }
                seenOfferIdsRef.current = new Set(nextIds);
                setOffers(mapped);
            }
        } catch {
            // silent
        }
    };

    // Echo + initial offers + countdown
    useEffect(() => {
        loadExistingOffers();

        const countdown = setInterval(() => {
            setOffers((prev) =>
                prev
                    .map((o) => ({ ...o, secondsLeft: Math.max(0, Math.floor(o.secondsLeft) - 1) }))
                    .filter((o) => o.secondsLeft > 0)
            );
        }, 1000);

        let channel = null;
        if (window.Echo && rider?.id) {
            channel = window.Echo.private(`rider.${rider.id}`);
            channel
                .listen('.delivery.offer', (e) => loadOffer(Number(e.order_id)))
                .listen('.order.ready', () => {
                    playBeep();
                    router.reload({ preserveScroll: true });
                })
                .listen('.order.verified', () => {
                    playBeep();
                    router.reload({ preserveScroll: true });
                })
                .listen('.order.cancelled', () => {
                    router.reload({ preserveScroll: true });
                });
        }

        return () => {
            clearInterval(countdown);
            if (channel && window.Echo) {
                channel.stopListening('.delivery.offer');
                channel.stopListening('.order.ready');
                channel.stopListening('.order.verified');
                channel.stopListening('.order.cancelled');
            }
        };
    }, [rider?.id]);

    useVisibilityPolling(
        loadExistingOffers,
        4000,
        !!rider?.id && !currentOrder && processingOrderId === null
    );

    useInertiaPolling(
        ['currentOrder', 'readyOrders', 'completedToday', 'earningsToday', 'rider'],
        4000,
        !!rider?.id && processingOrderId === null && !toggling
    );

    useEffect(() => {
        const prev = prevOrderRef.current;
        const curId = currentOrder?.id ?? null;
        const curStatus = currentOrder?.status ?? null;
        if (curId && curStatus === 'ready_for_pickup' && (prev.id !== curId || prev.status !== 'ready_for_pickup')) {
            playBeep();
        }
        prevOrderRef.current = { id: curId, status: curStatus };
    }, [currentOrder?.id, currentOrder?.status]);

    // Periodic GPS location sharing when online
    useEffect(() => {
        clearInterval(locTimerRef.current);
        if (!online || !navigator.geolocation) return;

        const sendLoc = () => {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    fetch('/rider/location', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf },
                        body: JSON.stringify({
                            latitude: pos.coords.latitude,
                            longitude: pos.coords.longitude,
                        }),
                    }).catch(() => {});
                },
                () => {}
            );
        };

        sendLoc();
        locTimerRef.current = setInterval(sendLoc, 10000);
        return () => clearInterval(locTimerRef.current);
    }, [online]);

    const toggleOnline = async () => {
        if (toggling || currentOrder) return;
        setToggling(true);
        setError('');
        try {
            const res = await fetch('/rider/online', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrf },
            });
            const data = await res.json();
            if (res.ok) {
                setOnline(!!data.is_online);
            } else {
                setError(data.message || 'Unable to change status.');
            }
        } catch {
            setError('Network error.');
        } finally {
            setToggling(false);
        }
    };

    const acceptOffer = async (orderId, confirmPrompt = false) => {
        if (processingOrderId) return;
        if (confirmPrompt && !confirm('Accept this order? Proceed to the restaurant for pickup.')) return;

        setProcessingOrderId(orderId);
        setError('');
        try {
            const res = await fetch(`/rider/orders/${orderId}/accept`, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrf,
                },
            });
            const data = await res.json();
            if (data.ok) {
                router.visit('/rider/dashboard');
            } else {
                setError(data.message || 'Could not accept order.');
                setOffers((prev) => prev.filter((o) => o.order_id !== orderId));
                setProcessingOrderId(null);
            }
        } catch {
            setError('Network error. Please try again.');
            setProcessingOrderId(null);
        }
    };

    const updateOrderStatus = (nextStatus) => {
        if (!currentOrder) return;
        router.patch(`/rider/orders/${currentOrder.id}/status`, { status: nextStatus }, { preserveScroll: true });
    };

    const recordPayment = () => {
        if (!currentOrder) return;
        router.post(`/rider/orders/${currentOrder.id}/payment`, {}, { preserveScroll: true });
    };

    const currentStageIdx = currentOrder ? STAGES.indexOf(currentOrder.status) : -1;

    return (
        <AppLayout title="Rider Dashboard">
            <div className="max-w-3xl mx-auto space-y-5">
                {error && (
                    <div className="p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg text-sm">
                        {error}
                    </div>
                )}

                {/* HERO HEADER */}
                <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5 transition-colors">
                    <div className="flex justify-between items-center gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="relative flex-shrink-0">
                                {user?.avatar_url ? (
                                    <img
                                        src={user.avatar_url}
                                        alt={user.name}
                                        className="w-14 h-14 rounded-full object-cover"
                                    />
                                ) : (
                                    <div className="w-14 h-14 rounded-full bg-orange-500 flex items-center justify-center text-white text-xl font-bold">
                                        {user?.initials}
                                    </div>
                                )}
                                <span
                                    className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-white dark:border-zinc-900 ${
                                        online ? 'bg-green-500' : 'bg-zinc-400'
                                    }`}
                                />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs text-zinc-500 dark:text-zinc-400">Welcome back,</p>
                                <h1 className="text-xl font-bold text-zinc-900 dark:text-white truncate">
                                    {user?.name}
                                </h1>
                            </div>
                        </div>

                        {currentOrder ? (
                            <button
                                type="button"
                                disabled
                                className="px-4 py-2 rounded-lg font-medium text-sm opacity-70 cursor-not-allowed bg-orange-500 text-white flex items-center gap-2 flex-shrink-0"
                            >
                                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                <span>Online</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={toggleOnline}
                                disabled={toggling}
                                className={`px-4 py-2 rounded-lg font-medium text-sm transition disabled:opacity-50 flex items-center gap-2 flex-shrink-0 ${
                                    online
                                        ? 'bg-orange-500 text-white'
                                        : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800'
                                }`}
                            >
                                <span
                                    className={`w-2 h-2 rounded-full ${
                                        online ? 'bg-white animate-pulse' : 'bg-zinc-400'
                                    }`}
                                />
                                <span>{online ? 'Online' : 'Offline'}</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* QUICK LINKS */}
                <div className="grid grid-cols-2 gap-3">
                    <Link
                        href="/rider/earnings"
                        className="group bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 hover:border-orange-400 transition flex items-center justify-between"
                    >
                        <div>
                            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-bold">
                                View Income
                            </p>
                            <p className="text-sm font-bold text-zinc-900 dark:text-white mt-0.5">Earnings</p>
                        </div>
                        <ForwardPill />
                    </Link>
                    <Link
                        href="/rider/history"
                        className="group bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-4 hover:border-orange-400 transition flex items-center justify-between"
                    >
                        <div>
                            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-bold">
                                Past Trips
                            </p>
                            <p className="text-sm font-bold text-zinc-900 dark:text-white mt-0.5">
                                Delivery History
                            </p>
                        </div>
                        <ForwardPill />
                    </Link>
                </div>

                {/* TODAY'S STATS */}
                {(completedToday > 0 || earningsToday > 0) && (
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4">
                            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-bold mb-1">
                                Completed Today
                            </p>
                            <p className="text-xl font-bold text-zinc-900 dark:text-white">{completedToday}</p>
                        </div>
                        <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-4">
                            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 uppercase font-bold mb-1">
                                Earned Today
                            </p>
                            <p className="text-xl font-bold text-orange-500">
                                ₱{Number(earningsToday).toFixed(0)}
                            </p>
                        </div>
                    </div>
                )}

                {/* READY FOR PICKUP ORDERS */}
                {!currentOrder && readyOrders.length > 0 && (
                    <div>
                        <h2 className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2 mb-3">
                            <span className="relative flex h-3 w-3">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-orange-500" />
                            </span>
                            Ready for Pickup
                            <span className="text-xs bg-orange-500 text-white px-2 py-0.5 rounded-full font-bold">
                                {readyOrders.length}
                            </span>
                        </h2>

                        <div className="space-y-3">
                            {readyOrders.map((order) => (
                                <div
                                    key={order.id}
                                    className="bg-white dark:bg-zinc-900 rounded-lg border-2 border-orange-500 overflow-hidden"
                                >
                                    <div className="px-5 py-3 bg-orange-500 text-white flex items-center justify-between">
                                        <div>
                                            <p className="font-bold text-sm">{order.restaurant_name}</p>
                                            <p className="text-[10px] text-white/80 uppercase font-medium">
                                                Ready — Pickup Now
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] text-white/80">Order #</p>
                                            <p className="text-base font-bold">{order.id}</p>
                                        </div>
                                    </div>
                                    <div className="p-5 space-y-3">
                                        <div>
                                            <p className="text-[10px] text-zinc-500 uppercase font-bold">Pickup From</p>
                                            <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                                                {order.restaurant_name}
                                            </p>
                                            <p className="text-xs text-zinc-500">{order.restaurant_address}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-zinc-500 uppercase font-bold">Deliver To</p>
                                            <p className="text-sm text-zinc-700 dark:text-zinc-300">
                                                {order.delivery_address}
                                            </p>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 bg-zinc-50 dark:bg-zinc-800 rounded-lg p-3 text-center">
                                            <div>
                                                <p className="text-[10px] text-zinc-500 uppercase font-bold">Food</p>
                                                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                                                    ₱{Number(order.food_cost).toFixed(0)}
                                                </p>
                                            </div>
                                            <div className="border-x border-zinc-200 dark:border-zinc-700">
                                                <p className="text-[10px] text-zinc-500 uppercase font-bold">Fee</p>
                                                <p className="text-sm font-bold text-orange-500">
                                                    ₱{Number(order.delivery_fee).toFixed(0)}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-zinc-500 uppercase font-bold">Items</p>
                                                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                                                    {order.items_count}
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={processingOrderId === order.id}
                                            onClick={() => acceptOffer(order.id, true)}
                                            className="w-full bg-orange-500 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-orange-600 transition disabled:opacity-50"
                                        >
                                            {processingOrderId === order.id ? 'Processing...' : 'Accept & Pickup'}
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* AVAILABLE REALTIME OFFERS */}
                {offers.length > 0 && (
                    <div>
                        <h2 className="font-semibold text-zinc-900 dark:text-white flex items-center gap-2 mb-3">
                            <span className="relative flex h-3 w-3">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-3 w-3 bg-orange-500" />
                            </span>
                            Available Offers
                            <span className="text-xs bg-orange-500 text-white px-2 py-0.5 rounded-full font-bold">
                                {offers.length}
                            </span>
                        </h2>

                        <div className="space-y-3">
                            {offers.map((offer) => (
                                <div
                                    key={offer.order_id}
                                    className="bg-white dark:bg-zinc-900 rounded-lg border-2 border-orange-500 overflow-hidden"
                                >
                                    <div className="h-1.5 bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                                        <div
                                            className="h-full bg-orange-500 transition-all"
                                            style={{ width: `${(offer.secondsLeft / offer.expires_in) * 100}%` }}
                                        />
                                    </div>
                                    <div className="px-5 py-3 bg-orange-500 text-white flex items-center justify-between">
                                        <div>
                                            <p className="font-bold text-sm">{offer.restaurant}</p>
                                            <p className="text-[10px] text-white/80 uppercase font-medium">
                                                Delivery Offer
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] text-white/80">Expires in</p>
                                            <p className="text-base font-bold">{offer.secondsLeft}s</p>
                                        </div>
                                    </div>
                                    <div className="p-5 space-y-3">
                                        <div>
                                            <p className="text-[10px] text-zinc-500 uppercase font-bold">Pickup From</p>
                                            <p className="text-sm font-semibold text-zinc-900 dark:text-white">
                                                {offer.restaurant}
                                            </p>
                                            <p className="text-xs text-zinc-500">{offer.restaurant_address}</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] text-zinc-500 uppercase font-bold">Deliver To</p>
                                            <p className="text-sm text-zinc-700 dark:text-zinc-300">
                                                {offer.delivery_address}
                                            </p>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 bg-zinc-50 dark:bg-zinc-800 rounded-lg p-3 text-center">
                                            <div>
                                                <p className="text-[10px] text-zinc-500 uppercase font-bold">Food</p>
                                                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                                                    ₱{offer.food_cost}
                                                </p>
                                            </div>
                                            <div className="border-x border-zinc-200 dark:border-zinc-700">
                                                <p className="text-[10px] text-zinc-500 uppercase font-bold">Fee</p>
                                                <p className="text-sm font-bold text-orange-500">
                                                    ₱{offer.delivery_fee}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-zinc-500 uppercase font-bold">Items</p>
                                                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                                                    {offer.items_count}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex gap-2 pt-1">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setOffers((prev) =>
                                                        prev.filter((o) => o.order_id !== offer.order_id)
                                                    )
                                                }
                                                className="flex-1 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white py-2.5 rounded-lg text-sm font-medium"
                                            >
                                                Decline
                                            </button>
                                            <button
                                                type="button"
                                                disabled={processingOrderId === offer.order_id}
                                                onClick={() => acceptOffer(offer.order_id)}
                                                className="flex-1 bg-orange-500 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-orange-600 transition"
                                            >
                                                {processingOrderId === offer.order_id ? 'Accepting...' : 'Accept'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* CURRENT ACTIVE ORDER */}
                {currentOrder && (
                    <>
                        {currentOrder.rider_state === 'waiting' && (
                            <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-5">
                                <p className="text-sm font-bold text-zinc-900 dark:text-white">
                                    Waiting for Restaurant
                                </p>
                                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                                    <strong className="text-orange-500">Wait for order verification</strong>.
                                </p>
                                <p className="mt-2 text-xs text-orange-500 font-medium">
                                    ● {currentOrder.rider_state_label}
                                </p>
                            </div>
                        )}
                        {currentOrder.rider_state === 'verified' && (
                            <div className="bg-orange-500 rounded-lg p-5 text-white">
                                <p className="text-sm font-bold">Verified — Proceed to Restaurant</p>
                                <p className="text-xs text-white/90 mt-1">
                                    Restaurant has started preparing. You may proceed to pickup.
                                </p>
                            </div>
                        )}
                        {currentOrder.rider_state === 'ready' && (
                            <div className="bg-orange-500 rounded-lg p-5 text-white">
                                <p className="text-sm font-bold">Food is Ready — Pickup Now</p>
                                <p className="text-xs text-white/90 mt-1">Ready na ang food. Kunin mo na agad.</p>
                            </div>
                        )}

                        <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                            <div className="px-5 py-4 bg-orange-500 text-white">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <p className="text-xs text-white/80 uppercase font-medium">Active Delivery</p>
                                        <h2 className="text-lg font-bold">Order #{currentOrder.id}</h2>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs px-3 py-1.5 rounded-lg bg-white/20 font-medium uppercase">
                                            {currentOrder.status.replace(/_/g, ' ')}
                                        </span>
                                        {currentOrder.verified_pickup_at && (
                                            <span className="text-[10px] bg-white text-orange-600 px-2 py-0.5 rounded-lg font-bold uppercase">
                                                Verified
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-1 mt-3">
                                    {STAGES.map((stage, idx) => (
                                        <div
                                            key={stage}
                                            className={`flex-1 h-1 rounded-full ${
                                                currentStageIdx >= idx ? 'bg-white' : 'bg-white/30'
                                            }`}
                                        />
                                    ))}
                                </div>
                                <div className="flex justify-between mt-1 text-[10px] text-white/80">
                                    {STAGE_LABELS.map((lbl) => (
                                        <span key={lbl}>{lbl}</span>
                                    ))}
                                </div>
                            </div>

                            <div className="p-5 space-y-4">
                                <div>
                                    <p className="text-[10px] text-zinc-500 uppercase font-bold mb-0.5">Pickup From</p>
                                    <p className="font-bold text-sm text-zinc-900 dark:text-white">
                                        {currentOrder.restaurant?.name}
                                    </p>
                                    <p className="text-xs text-zinc-500">{currentOrder.restaurant?.address}</p>

                                    {currentOrder.is_prepaid ? (
                                        <div className="mt-2">
                                            <div className="flex items-center justify-between bg-green-500 rounded-lg px-3 py-2 text-white">
                                                <span className="text-xs font-bold">
                                                    PAID via {currentOrder.payment_method_label}
                                                </span>
                                                <span className="text-sm font-bold">
                                                    ₱{currentOrder.total_amount.toFixed(2)}
                                                </span>
                                            </div>
                                            {currentOrder.payment_reference && (
                                                <p className="text-[10px] text-gray-500 mt-1">
                                                    Huwag nang maningil ng cash. Ref:{' '}
                                                    <span className="font-mono font-bold">
                                                        {currentOrder.payment_reference}
                                                    </span>
                                                </p>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="mt-2">
                                            <div className="flex items-center justify-between bg-orange-500 rounded-lg px-3 py-2 text-white">
                                                <span className="text-xs">Collect from customer:</span>
                                                <span className="text-sm font-bold">
                                                    ₱{currentOrder.total_amount.toFixed(2)}
                                                </span>
                                            </div>
                                            <p className="inline-flex items-center gap-1 text-[10px] text-orange-600 dark:text-orange-400 mt-1 font-medium">
                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                                                </svg>
                                                <span>Cash on Delivery</span>
                                            </p>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <p className="text-[10px] text-zinc-500 uppercase font-bold mb-0.5">Deliver To</p>
                                    <p className="font-bold text-sm text-zinc-900 dark:text-white">
                                        {currentOrder.customer?.name}
                                    </p>
                                    <p className="text-xs text-zinc-500">{currentOrder.delivery_address}</p>
                                </div>

                                <Link
                                    href={`/rider/chat/${currentOrder.id}`}
                                    className="group flex items-center justify-between gap-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg px-4 py-3 transition"
                                >
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-orange-500 flex items-center justify-center text-white">
                                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                            </svg>
                                        </div>
                                        <div>
                                            <p className="font-bold text-sm text-zinc-900 dark:text-white">
                                                Chat with Customer
                                            </p>
                                            <p className="text-xs text-zinc-500">{currentOrder.customer?.name}</p>
                                        </div>
                                    </div>
                                    <ForwardPill />
                                </Link>

                                <div className="flex flex-wrap gap-2 pt-2">
                                    {currentOrder.status === 'ready_for_pickup' && (
                                        <button
                                            type="button"
                                            onClick={() => updateOrderStatus('picked_up')}
                                            className="w-full bg-orange-500 text-white px-4 py-3 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                                        >
                                            Mark as Picked Up
                                        </button>
                                    )}
                                    {currentOrder.status === 'picked_up' && (
                                        <button
                                            type="button"
                                            onClick={() => updateOrderStatus('out_for_delivery')}
                                            className="w-full bg-orange-500 text-white px-4 py-3 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                                        >
                                            Out for Delivery
                                        </button>
                                    )}
                                    {currentOrder.status === 'out_for_delivery' && (
                                        <button
                                            type="button"
                                            onClick={() => updateOrderStatus('delivered')}
                                            className="w-full bg-orange-500 text-white px-4 py-3 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                                        >
                                            Mark as Delivered
                                        </button>
                                    )}
                                    {currentOrder.status === 'rider_assigned' && (
                                        <div className="w-full p-3 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg text-center">
                                            <p className="text-xs font-medium text-zinc-500">
                                                The restaurant is preparing the order
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {currentOrder.status === 'delivered' && !currentOrder.has_payment && (
                                    <div className="p-4 bg-zinc-50 dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700 space-y-3">
                                        <p className="font-bold text-sm text-zinc-900 dark:text-white">
                                            Record Payment
                                        </p>
                                        {currentOrder.commission_amount > 0 && (
                                            <p className="text-xs text-zinc-600 dark:text-zinc-400">
                                                Platform fee: ₱{currentOrder.commission_amount.toFixed(2)} (
                                                {currentOrder.commission_rate}%). Pay restaurant ₱
                                                {currentOrder.restaurant_earnings.toFixed(2)}.
                                            </p>
                                        )}
                                        <div className="text-xs space-y-1">
                                            <div className="flex justify-between">
                                                <span>Paid to restaurant</span>
                                                <span className="font-bold">
                                                    ₱{currentOrder.restaurant_earnings.toFixed(2)}
                                                </span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span>Collected from customer</span>
                                                <span className="font-bold">
                                                    ₱{currentOrder.total_amount.toFixed(2)}
                                                </span>
                                            </div>
                                            <div className="flex justify-between text-orange-500 font-bold pt-1 border-t">
                                                <span>Your earnings</span>
                                                <span>₱{currentOrder.delivery_fee.toFixed(2)}</span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={recordPayment}
                                            className="w-full bg-orange-500 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-orange-600 transition"
                                        >
                                            Record Payment
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        <FloatingRiderMap order={currentOrder} rider={rider} riderName={user?.name} />
                    </>
                )}

                {/* WAITING / OFFLINE STATE */}
                {!currentOrder && online && offers.length === 0 && (
                    <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-10 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-orange-500 mb-4">
                            <span className="w-3 h-3 rounded-full bg-white animate-ping" />
                        </div>
                        <h3 className="font-bold text-zinc-900 dark:text-white mb-1">You&apos;re Online</h3>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400">Waiting for delivery offers...</p>
                    </div>
                )}

                {!currentOrder && !online && (
                    <div className="bg-white dark:bg-zinc-900 rounded-lg border border-zinc-200 dark:border-zinc-800 p-10 text-center">
                        <h3 className="font-bold text-zinc-900 dark:text-white mb-1">You&apos;re Offline</h3>
                        <p className="text-sm text-zinc-500 dark:text-zinc-400">
                            Toggle online to start receiving offers
                        </p>
                        <button
                            type="button"
                            onClick={toggleOnline}
                            className="mt-4 bg-orange-500 text-white px-6 py-2.5 rounded-lg font-medium text-sm hover:bg-orange-600 transition"
                        >
                            Go Online
                        </button>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
