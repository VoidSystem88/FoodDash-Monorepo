import { useEffect, useRef, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { useInertiaPolling } from '../../utils/polling';

const TERMINAL_STATUSES = ['cancelled', 'rejected', 'no_rider'];

const ISSUE_PRESETS = [
    'Rider marked delivered, but food never arrived',
    'Order still has not arrived',
    'Rider is unreachable and order is missing',
];

const STEPS = ['Placed', 'Confirmed', 'Preparing', 'Rider', 'On the way', 'Delivered'];

const STATUS_LABELS = {
    received: 'Waiting for restaurant confirmation',
    confirmed: 'Restaurant confirmed your order',
    preparing: 'Preparing your food',
    finding_rider: 'Finding a rider',
    rider_assigned: 'Rider assigned — waiting for restaurant to prepare',
    ready_for_pickup: 'Food is ready for pickup',
    picked_up: 'Rider picked up your order',
    out_for_delivery: 'Order is on the way',
    delivered: 'Order delivered',
    no_rider: 'No rider available',
    cancelled: 'Order cancelled',
    rejected: 'Order rejected by restaurant',
};

const STEP_MAP = {
    received: 0,
    confirmed: 1,
    preparing: 2,
    finding_rider: 3,
    rider_assigned: 3,
    ready_for_pickup: 3,
    picked_up: 4,
    out_for_delivery: 4,
    delivered: 5,
    no_rider: 0,
    cancelled: 0,
    rejected: 0,
};

const haversineKm = (lat1, lng1, lat2, lng2) => {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const formatDistance = (km) => {
    if (!Number.isFinite(km)) return '';
    if (km < 0.1) return `${Math.max(1, Math.round(km * 1000))} m (Almost there)`;
    if (km < 1) return `${Math.round(km * 1000)} m`;
    return `${km.toFixed(2)} km`;
};

const formatEtaMinutes = (min) => {
    if (!Number.isFinite(min)) return '';
    if (min < 1) return 'Arriving';
    return `${Math.round(min)} min`;
};

export default function Track({ order }) {
    const { auth = {} } = usePage().props;
    const user = auth.user;

    const [status, setStatus] = useState(order.status);
    const [distanceText, setDistanceText] = useState('');
    const [etaText, setEtaText] = useState('');
    const [hasLiveRiderGps, setHasLiveRiderGps] = useState(Boolean(order.rider_lat && order.rider_lng));
    const [lastUpdated, setLastUpdated] = useState(
        order.rider_location_at_human ? `GPS: ${order.rider_location_at_human}` : ''
    );
    const [showCancel, setShowCancel] = useState(false);
    const [cancelReason, setCancelReason] = useState('');
    const [showReceiveConfirm, setShowReceiveConfirm] = useState(false);
    const [receiving, setReceiving] = useState(false);
    const [showIssueModal, setShowIssueModal] = useState(false);
    const [issueReason, setIssueReason] = useState('');
    const [reportingIssue, setReportingIssue] = useState(false);

    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const riderMarkerRef = useRef(null);
    const routeLineRef = useRef(null);
    const debounceRef = useRef(null);
    const hasFittedRef = useRef(false);
    const lastRiderCoordsRef = useRef({ lat: order.rider_lat, lng: order.rider_lng });

    const isDone =
        TERMINAL_STATUSES.includes(status) ||
        (status === 'delivered' && (order.is_confirmed_received || order.has_delivery_issue));

    useInertiaPolling(
        ['order'],
        4000,
        !isDone && !showCancel && !showReceiveConfirm && !showIssueModal
    );

    const showMap =
        order.has_rider &&
        ['rider_assigned', 'preparing', 'ready_for_pickup', 'picked_up', 'out_for_delivery'].includes(status);

    useEffect(() => {
        setStatus(order.status);
    }, [order.status]);

    // Echo real-time order updates & rider location
    useEffect(() => {
        if (!window.Echo) return;
        const channel = window.Echo.private(`order.${order.id}`);

        channel
            .listen('.order.status', (e) => {
                setStatus(e.status);
                router.reload({ only: ['order'] });
            })
            .listen('.rider.assigned', (e) => {
                setStatus(e.status);
                router.reload({ only: ['order'] });
            })
            .listen('.no.rider', () => {
                setStatus('no_rider');
            })
            .listen('.rider.location', (e) => {
                const lat = Number(e.latitude);
                const lng = Number(e.longitude);
                if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

                lastRiderCoordsRef.current = { lat, lng };
                setHasLiveRiderGps(true);
                setLastUpdated(
                    'Updated: ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
                );

                const directKm = haversineKm(lat, lng, order.delivery_lat, order.delivery_lng);
                setDistanceText(formatDistance(directKm));
                setEtaText(formatEtaMinutes((directKm / 25) * 60));

                if (riderMarkerRef.current) {
                    riderMarkerRef.current.setLatLng([lat, lng]);
                    riderMarkerRef.current.setPopupContent(
                        `${order.rider_name || 'Rider'} · ${formatDistance(directKm)} away`
                    );
                }

                clearTimeout(debounceRef.current);
                debounceRef.current = setTimeout(() => {
                    drawRoute(lat, lng, order.delivery_lat, order.delivery_lng);
                }, 800);
            });

        return () => {
            clearTimeout(debounceRef.current);
            window.Echo.leave(`order.${order.id}`);
        };
    }, [order.id]);

    const fitRiderAndCustomer = () => {
        const L = window.L;
        const map = mapInstanceRef.current;
        if (!L || !map) return;

        const rLat = lastRiderCoordsRef.current.lat ?? order.restaurant_lat;
        const rLng = lastRiderCoordsRef.current.lng ?? order.restaurant_lng;
        const bounds = L.latLngBounds([
            [rLat, rLng],
            [order.delivery_lat, order.delivery_lng],
        ]);
        map.fitBounds(bounds, { padding: [45, 45] });
    };

    const drawRoute = async (fromLat, fromLng, toLat, toLng) => {
        const L = window.L;
        const map = mapInstanceRef.current;
        if (!L || !map) return;

        const fallbackKm = haversineKm(fromLat, fromLng, toLat, toLng);
        const fallbackDist = formatDistance(fallbackKm);
        const fallbackEta = formatEtaMinutes((fallbackKm / 25) * 60);
        setDistanceText(fallbackDist);
        setEtaText(fallbackEta);

        if (routeLineRef.current) {
            map.removeLayer(routeLineRef.current);
            routeLineRef.current = null;
        }

        try {
            const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
            const res = await fetch(url);
            const data = await res.json();
            if (!data.routes?.length) throw new Error('No route');

            const route = data.routes[0];
            const latlngs = route.geometry.coordinates.map((c) => [c[1], c[0]]);
            routeLineRef.current = L.polyline(latlngs, {
                color: '#f97316',
                weight: 4,
                opacity: 0.8,
            }).addTo(map);

            const km = route.distance / 1000;
            const min = route.duration / 60;
            const distLabel = formatDistance(km);
            setDistanceText(distLabel);
            setEtaText(formatEtaMinutes(min));

            if (riderMarkerRef.current) {
                riderMarkerRef.current.setPopupContent(`${order.rider_name || 'Rider'} · ${distLabel} away`);
            }

            if (!hasFittedRef.current) {
                hasFittedRef.current = true;
                map.fitBounds(routeLineRef.current.getBounds(), { padding: [40, 40] });
            }
        } catch {
            routeLineRef.current = L.polyline(
                [
                    [fromLat, fromLng],
                    [toLat, toLng],
                ],
                { color: '#f97316', weight: 3, opacity: 0.55, dashArray: '8, 8' }
            ).addTo(map);

            if (riderMarkerRef.current) {
                riderMarkerRef.current.setPopupContent(`${order.rider_name || 'Rider'} · ${fallbackDist} away`);
            }

            if (!hasFittedRef.current) {
                hasFittedRef.current = true;
                fitRiderAndCustomer();
            }
        }
    };

    // Init Leaflet map
    useEffect(() => {
        if (!showMap || !mapRef.current || !window.L || mapInstanceRef.current) return;
        const L = window.L;

        const hasGps = Boolean(order.rider_lat && order.rider_lng);
        setHasLiveRiderGps(hasGps);
        const rLat = order.rider_lat ?? order.restaurant_lat;
        const rLng = order.rider_lng ?? order.restaurant_lng;
        hasFittedRef.current = false;

        const map = L.map(mapRef.current).setView([rLat, rLng], 14);
        mapInstanceRef.current = map;

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap',
            maxZoom: 19,
        }).addTo(map);

        const customerImg = user?.gender === 'female' ? '/images/customergirl.png' : '/images/customerman.png';

        const restIcon = L.divIcon({
            html: `<div style="width:44px;height:44px;border-radius:50%;overflow:hidden;border:3px solid #f97316;background:#fff"><img src="${
                order.restaurant_image_url || '/images/noimg.png'
            }" style="width:100%;height:100%;object-fit:cover"/></div>`,
            className: '',
            iconSize: [44, 44],
            iconAnchor: [22, 22],
        });

        const custIcon = L.divIcon({
            html: `<img src="${customerImg}" style="width:44px;height:44px;object-fit:contain"/>`,
            className: '',
            iconSize: [44, 44],
            iconAnchor: [22, 22],
        });

        const riderIcon = L.divIcon({
            html: `<img src="/images/rider.png" style="width:50px;height:50px;object-fit:contain"/>`,
            className: '',
            iconSize: [50, 50],
            iconAnchor: [25, 25],
        });

        L.marker([order.restaurant_lat, order.restaurant_lng], { icon: restIcon })
            .addTo(map)
            .bindPopup(order.restaurant_name);

        L.marker([order.delivery_lat, order.delivery_lng], { icon: custIcon })
            .addTo(map)
            .bindPopup('Your Address');

        const initialKm = haversineKm(rLat, rLng, order.delivery_lat, order.delivery_lng);
        const initialDist = formatDistance(initialKm);

        riderMarkerRef.current = L.marker([rLat, rLng], { icon: riderIcon })
            .addTo(map)
            .bindPopup(`${order.rider_name || 'Rider'} · ${initialDist} away`);

        drawRoute(rLat, rLng, order.delivery_lat, order.delivery_lng);

        return () => {
            map.remove();
            mapInstanceRef.current = null;
            riderMarkerRef.current = null;
            routeLineRef.current = null;
        };
    }, [showMap]);

    // Sync rider marker smoothly when polled order props update
    useEffect(() => {
        if (!showMap || !riderMarkerRef.current || !order.rider_lat || !order.rider_lng) return;
        setHasLiveRiderGps(true);

        const prev = lastRiderCoordsRef.current;
        if (prev.lat === order.rider_lat && prev.lng === order.rider_lng) {
            if (order.rider_location_at_human) {
                setLastUpdated(`GPS: ${order.rider_location_at_human}`);
            }
            return;
        }

        lastRiderCoordsRef.current = { lat: order.rider_lat, lng: order.rider_lng };
        riderMarkerRef.current.setLatLng([order.rider_lat, order.rider_lng]);
        setLastUpdated('Updated: ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        drawRoute(order.rider_lat, order.rider_lng, order.delivery_lat, order.delivery_lng);
    }, [showMap, order.rider_lat, order.rider_lng, order.rider_location_at_human]);

    const stepIndex = STEP_MAP[status] ?? 0;

    const submitCancel = (e) => {
        e.preventDefault();
        if (!cancelReason.trim()) return;
        router.post(
            `/orders/${order.id}/cancel`,
            { cancellation_reason: cancelReason },
            { onSuccess: () => setShowCancel(false) }
        );
    };

    const submitReceive = () => {
        if (receiving) return;
        setReceiving(true);
        router.post(
            `/orders/${order.id}/receive`,
            {},
            {
                preserveScroll: true,
                onSuccess: () => setShowReceiveConfirm(false),
                onFinish: () => setReceiving(false),
            }
        );
    };

    const submitIssue = (e) => {
        e.preventDefault();
        if (issueReason.trim().length < 5 || reportingIssue) return;
        setReportingIssue(true);
        router.post(
            `/orders/${order.id}/not-received`,
            { reason: issueReason.trim() },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setShowIssueModal(false);
                    setIssueReason('');
                },
                onFinish: () => setReportingIssue(false),
            }
        );
    };

    return (
        <AppLayout title={`Order #${order.id}`}>
            <div className="max-w-3xl mx-auto space-y-5">
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/orders"
                            aria-label="Back to Orders"
                            className="w-9 h-9 rounded-full bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 shadow-sm flex items-center justify-center text-gray-600 dark:text-neutral-300 hover:text-orange-600 hover:border-orange-300 transition flex-shrink-0"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                            </svg>
                        </Link>
                        <h1 className="text-xl font-bold text-gray-900 dark:text-neutral-100">
                            Order #{order.id} · {order.restaurant_name}
                        </h1>
                    </div>
                    {order.can_chat && (
                        <Link
                            href={`/chat/${order.id}`}
                            className="bg-orange-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-orange-700"
                        >
                            Chat Rider
                        </Link>
                    )}
                </div>

                {/* STATUS CARD */}
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-5">
                    <p className="text-xs uppercase tracking-wider text-gray-500 font-bold mb-1">Current Status</p>
                    <p
                        className={`text-lg font-bold ${
                            TERMINAL_STATUSES.includes(status) || order.has_delivery_issue
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-gray-900 dark:text-neutral-100'
                        }`}
                    >
                        {order.has_delivery_issue
                            ? 'Reported: Order did not arrive'
                            : order.is_confirmed_received
                                ? 'Order received — confirmed!'
                                : STATUS_LABELS[status] || status.replace(/_/g, ' ')}
                    </p>

                    {status === 'rejected' && (
                        <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 p-4 space-y-2.5">
                            <div className="flex items-start gap-2.5">
                                <svg className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                                <div className="space-y-1">
                                    <p className="text-sm font-bold text-red-800 dark:text-red-200">
                                        Why your order was rejected
                                    </p>
                                    <p className="text-sm text-red-700 dark:text-red-300 font-medium">
                                        {order.rejection_reason || 'No specific reason was provided by the restaurant.'}
                                    </p>
                                    {order.payment_method && order.payment_method !== 'cod' ? (
                                        <p className="text-xs text-red-600 dark:text-red-400 pt-1">
                                            Payment method: {order.payment_method.toUpperCase()}
                                            {order.payment_reference ? ` (Ref: ${order.payment_reference})` : ''}. Please keep your reference if you need refund assistance.
                                        </p>
                                    ) : (
                                        <p className="text-xs text-red-600 dark:text-red-400 pt-1">
                                            Cash on Delivery — no payment was charged.
                                        </p>
                                    )}
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-2 pt-1">
                                <Link
                                    href="/restaurants"
                                    className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 transition"
                                >
                                    Browse Other Restaurants
                                </Link>
                                {order.restaurant_id && (
                                    <Link
                                        href={`/restaurants/${order.restaurant_id}`}
                                        className="px-4 py-2 rounded-xl border border-red-300 dark:border-red-700 text-red-700 dark:text-red-300 text-xs font-bold hover:bg-red-100/50 dark:hover:bg-red-950/50 transition"
                                    >
                                        View {order.restaurant_name}
                                    </Link>
                                )}
                            </div>
                        </div>
                    )}

                    {status === 'cancelled' && (
                        <div className="mt-4 rounded-xl bg-gray-50 dark:bg-dark-850 border border-gray-200 dark:border-dark-700 p-4 space-y-1.5">
                            <p className="text-sm font-bold text-gray-800 dark:text-neutral-200">
                                Order Cancelled
                            </p>
                            {order.cancellation_reason && (
                                <p className="text-sm text-gray-600 dark:text-neutral-300">
                                    Reason: {order.cancellation_reason}
                                </p>
                            )}
                        </div>
                    )}

                    {status === 'no_rider' && (
                        <div className="mt-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 space-y-2">
                            <p className="text-sm font-bold text-amber-800 dark:text-amber-200">
                                No Rider Available
                            </p>
                            <p className="text-xs text-amber-700 dark:text-amber-300">
                                Unfortunately, no delivery rider was available to accept this order right now.
                            </p>
                            <Link
                                href="/restaurants"
                                className="inline-flex px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 transition"
                            >
                                Order Again
                            </Link>
                        </div>
                    )}

                    {!TERMINAL_STATUSES.includes(status) && (
                        <>
                            <div className="mt-6 flex items-center">
                                {STEPS.map((step, i) => (
                                    <div key={step} className="flex items-center flex-1 last:flex-none">
                                        <div
                                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                                                stepIndex >= i
                                                    ? 'bg-gradient-to-br from-orange-500 to-orange-600 text-white'
                                                    : 'bg-gray-200 dark:bg-dark-700 text-gray-500'
                                            }`}
                                        >
                                            {i + 1}
                                        </div>
                                        {i < STEPS.length - 1 && (
                                            <div
                                                className={`flex-1 h-0.5 mx-1 ${
                                                    stepIndex > i ? 'bg-orange-500' : 'bg-gray-200 dark:bg-dark-700'
                                                }`}
                                            />
                                        )}
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-between mt-2">
                                {STEPS.map((step, i) => (
                                    <span
                                        key={step}
                                        className={`text-[10px] sm:text-xs ${
                                            stepIndex >= i
                                                ? 'text-gray-900 dark:text-white font-bold'
                                                : 'text-gray-400'
                                        }`}
                                    >
                                        {step}
                                    </span>
                                ))}
                            </div>
                        </>
                    )}
                </div>

                {/* ORDER RECEIVED / NON-DELIVERY CONFIRMATION CARD */}
                {order.has_delivery_issue ? (
                    <div className="bg-red-50 dark:bg-red-950/30 rounded-2xl border border-red-200 dark:border-red-800 p-5 flex justify-between items-center gap-4 flex-wrap">
                        <div className="space-y-1 max-w-xl">
                            <p className="text-sm font-bold text-red-800 dark:text-red-200">
                                Non-Delivery Reported ({order.delivery_issue_reported_at_human})
                            </p>
                            <p className="text-xs text-red-700 dark:text-red-300">
                                Reason: {order.delivery_issue_reason}
                            </p>
                            <p className="text-xs text-red-600 dark:text-red-400">
                                The restaurant, rider, and support team have been alerted.
                            </p>
                        </div>
                        {order.can_confirm_received && (
                            <button
                                type="button"
                                onClick={() => setShowReceiveConfirm(true)}
                                className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
                            >
                                I Received It Now
                            </button>
                        )}
                    </div>
                ) : order.is_confirmed_received ? (
                    <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-800 p-5 flex justify-between items-center gap-3 flex-wrap">
                        <div>
                            <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                                Order Received Confirmed
                            </p>
                            <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                                Confirmed on {order.customer_received_at_human}. Thank you!
                            </p>
                        </div>
                        {order.can_review && (
                            <Link
                                href="/orders"
                                className="bg-amber-500 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-amber-600 transition"
                            >
                                Rate &amp; Review
                            </Link>
                        )}
                    </div>
                ) : order.can_confirm_received && (
                    <div
                        className={`rounded-2xl border p-5 flex justify-between items-center gap-4 flex-wrap ${
                            status === 'delivered'
                                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                                : 'bg-white dark:bg-dark-800 border-gray-200 dark:border-dark-700'
                        }`}
                    >
                        <div className="space-y-1 max-w-md">
                            <p className="text-sm font-bold text-gray-900 dark:text-neutral-100">
                                {status === 'delivered'
                                    ? 'Rider marked this order as delivered — did it arrive?'
                                    : 'Did your order arrive?'}
                            </p>
                            <p className="text-xs text-gray-600 dark:text-neutral-400">
                                {status === 'delivered'
                                    ? 'Confirm once the food is in your hands, or report immediately if it did not arrive.'
                                    : 'Tap Order Received once the rider hands over your food.'}
                            </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            {order.can_report_not_received && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowIssueModal(true);
                                        setIssueReason('');
                                    }}
                                    className="border border-red-400 text-red-600 dark:text-red-400 px-4 py-2 rounded-xl text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                                >
                                    Order Didn&apos;t Arrive
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowReceiveConfirm(true)}
                                className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
                            >
                                Order Received
                            </button>
                        </div>
                    </div>
                )}

                {/* LIVE MAP */}
                {showMap && (
                    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 overflow-hidden">
                        <div className="px-5 py-3 border-b border-gray-100 dark:border-dark-700 flex justify-between items-center gap-2 flex-wrap text-xs">
                            <div className="flex items-center gap-2">
                                <span className="font-bold text-gray-900 dark:text-neutral-100">Live Delivery Map</span>
                                {hasLiveRiderGps && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold uppercase">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Live
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-3 text-gray-500 dark:text-neutral-400">
                                {lastUpdated && <span>{lastUpdated}</span>}
                                <button
                                    type="button"
                                    onClick={fitRiderAndCustomer}
                                    className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-dark-600 text-gray-700 dark:text-neutral-200 font-semibold hover:bg-gray-50 dark:hover:bg-dark-700 transition"
                                >
                                    Recenter
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 divide-x divide-gray-100 dark:divide-dark-700 border-b border-gray-100 dark:border-dark-700 bg-gray-50/70 dark:bg-dark-850/60">
                            <div className="px-4 py-2.5">
                                <p className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-neutral-400 font-bold">
                                    Rider
                                </p>
                                <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-neutral-100 truncate mt-0.5">
                                    {order.rider_name || 'Assigned'}
                                </p>
                            </div>
                            <div className="px-4 py-2.5">
                                <p className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-neutral-400 font-bold">
                                    Distance to You
                                </p>
                                <p className="text-xs sm:text-sm font-bold text-orange-600 dark:text-orange-400 mt-0.5">
                                    {distanceText || 'Calculating...'}
                                </p>
                            </div>
                            <div className="px-4 py-2.5">
                                <p className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-neutral-400 font-bold">
                                    Est. Arrival
                                </p>
                                <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-neutral-100 mt-0.5">
                                    {etaText || '—'}
                                </p>
                            </div>
                        </div>

                        {!hasLiveRiderGps && (
                            <div className="px-5 py-1.5 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-100 dark:border-amber-900/50 text-[11px] text-amber-700 dark:text-amber-300">
                                Waiting for rider&apos;s live GPS signal — showing distance from restaurant for now.
                            </div>
                        )}

                        <div ref={mapRef} className="w-full h-72 z-10" />
                    </div>
                )}

                {/* CANCEL OPTION */}
                {order.can_cancel && (
                    <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-5 flex justify-between items-center gap-3 flex-wrap">
                        <div>
                            <p className="text-sm font-bold text-gray-900 dark:text-neutral-100">Need to cancel?</p>
                            <p className="text-xs text-gray-500">You can cancel while it is still being processed.</p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowCancel(true)}
                            className="bg-red-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-red-700"
                        >
                            Cancel Order
                        </button>
                    </div>
                )}

                {/* ITEMS & TOTAL */}
                <div className="bg-white dark:bg-dark-800 rounded-2xl border border-gray-200 dark:border-dark-700 p-5 space-y-3">
                    <h2 className="font-bold text-gray-900 dark:text-neutral-100">Order Summary</h2>
                    <div className="divide-y divide-gray-100 dark:divide-dark-700">
                        {order.items.map((item) => (
                            <div key={item.id} className="py-2 flex justify-between text-sm">
                                <span className="text-gray-700 dark:text-neutral-300">
                                    {item.quantity}× {item.name}
                                </span>
                                <span className="font-semibold text-gray-900 dark:text-neutral-100">
                                    ₱{(Number(item.price) * item.quantity).toFixed(2)}
                                </span>
                            </div>
                        ))}
                    </div>
                    <div className="pt-3 border-t border-gray-100 dark:border-dark-700 space-y-1 text-sm">
                        <div className="flex justify-between text-gray-500">
                            <span>Food cost</span>
                            <span>₱{Number(order.food_cost).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-gray-500">
                            <span>Delivery fee</span>
                            <span>₱{Number(order.delivery_fee).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-base text-gray-900 dark:text-neutral-100 pt-2">
                            <span>Total</span>
                            <span className="text-orange-600">₱{Number(order.total_amount).toFixed(2)}</span>
                        </div>
                    </div>
                </div>

                {/* ORDER RECEIVED / NON-DELIVERY CONFIRMATION CARD */}
                {order.has_delivery_issue ? (
                    <div className="bg-red-50 dark:bg-red-950/30 rounded-2xl border border-red-200 dark:border-red-800 p-5 flex justify-between items-center gap-4 flex-wrap">
                        <div className="space-y-1 max-w-xl">
                            <p className="text-sm font-bold text-red-800 dark:text-red-200">
                                Non-Delivery Reported ({order.delivery_issue_reported_at_human})
                            </p>
                            <p className="text-xs text-red-700 dark:text-red-300">
                                Reason: {order.delivery_issue_reason}
                            </p>
                            <p className="text-xs text-red-600 dark:text-red-400">
                                The restaurant, rider, and support team have been alerted.
                            </p>
                        </div>
                        {order.can_confirm_received && (
                            <button
                                type="button"
                                onClick={() => setShowReceiveConfirm(true)}
                                className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
                            >
                                I Received It Now
                            </button>
                        )}
                    </div>
                ) : order.is_confirmed_received ? (
                    <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-800 p-5 flex justify-between items-center gap-3 flex-wrap">
                        <div>
                            <p className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                                Order Received Confirmed
                            </p>
                            <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5">
                                Confirmed on {order.customer_received_at_human}. Thank you!
                            </p>
                        </div>
                        {order.can_review && (
                            <Link
                                href="/orders"
                                className="bg-amber-500 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-amber-600 transition"
                            >
                                Rate &amp; Review
                            </Link>
                        )}
                    </div>
                ) : order.can_confirm_received && (
                    <div
                        className={`rounded-2xl border p-5 flex justify-between items-center gap-4 flex-wrap ${
                            status === 'delivered'
                                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
                                : 'bg-white dark:bg-dark-800 border-gray-200 dark:border-dark-700'
                        }`}
                    >
                        <div className="space-y-1 max-w-md">
                            <p className="text-sm font-bold text-gray-900 dark:text-neutral-100">
                                {status === 'delivered'
                                    ? 'Rider marked this order as delivered — did it arrive?'
                                    : 'Did your order arrive?'}
                            </p>
                            <p className="text-xs text-gray-600 dark:text-neutral-400">
                                {status === 'delivered'
                                    ? 'Confirm once the food is in your hands, or report immediately if it did not arrive.'
                                    : 'Tap Order Received once the rider hands over your food.'}
                            </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            {order.can_report_not_received && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowIssueModal(true);
                                        setIssueReason('');
                                    }}
                                    className="border border-red-400 text-red-600 dark:text-red-400 px-4 py-2 rounded-xl text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/30 transition"
                                >
                                    Order Didn&apos;t Arrive
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setShowReceiveConfirm(true)}
                                className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition"
                            >
                                Order Received
                            </button>
                        </div>
                    </div>
                )}

                {showCancel && (
                    <div
                        className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
                        onClick={() => setShowCancel(false)}
                    >
                        <form
                            onSubmit={submitCancel}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-dark-800 rounded-2xl max-w-md w-full p-6 space-y-4"
                        >
                            <h3 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                                Cancel Order #{order.id}
                            </h3>
                            <textarea
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                required
                                rows={3}
                                placeholder="Reason for cancellation..."
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-xl p-3 text-sm"
                            />
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowCancel(false)}
                                    className="flex-1 border border-gray-300 py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Back
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 bg-red-600 text-white py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Confirm Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {showReceiveConfirm && (
                    <div
                        className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
                        onClick={() => !receiving && setShowReceiveConfirm(false)}
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-dark-800 rounded-2xl max-w-md w-full p-6 space-y-4"
                        >
                            <h3 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                                Confirm Order Received?
                            </h3>
                            <p className="text-sm text-gray-600 dark:text-neutral-300">
                                Only confirm if your food from <strong>{order.restaurant_name}</strong> (Order #{order.id}) has actually arrived.
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={receiving}
                                    onClick={() => setShowReceiveConfirm(false)}
                                    className="flex-1 border border-gray-300 dark:border-dark-600 py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Not Yet
                                </button>
                                <button
                                    type="button"
                                    disabled={receiving}
                                    onClick={submitReceive}
                                    className="flex-1 bg-emerald-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50"
                                >
                                    {receiving ? 'Confirming...' : 'Yes, Order Received'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {showIssueModal && (
                    <div
                        className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
                        onClick={() => !reportingIssue && setShowIssueModal(false)}
                    >
                        <form
                            onSubmit={submitIssue}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-white dark:bg-dark-800 rounded-2xl max-w-md w-full p-6 space-y-4"
                        >
                            <div>
                                <h3 className="text-lg font-bold text-gray-900 dark:text-neutral-100">
                                    Order Didn&apos;t Arrive (#{order.id})
                                </h3>
                                <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1">
                                    This alerts the restaurant, rider, and support team immediately.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {ISSUE_PRESETS.map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        onClick={() => setIssueReason(preset)}
                                        className={`text-left text-xs px-2.5 py-1.5 rounded-lg border transition ${
                                            issueReason === preset
                                                ? 'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 font-semibold'
                                                : 'border-gray-200 dark:border-dark-600 text-gray-600 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-dark-850'
                                        }`}
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                            <textarea
                                value={issueReason}
                                onChange={(e) => setIssueReason(e.target.value)}
                                required
                                minLength={5}
                                rows={3}
                                placeholder="Describe what happened (min 5 characters)..."
                                className="w-full border border-gray-300 dark:border-dark-600 dark:bg-dark-850 rounded-xl p-3 text-sm"
                            />
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    disabled={reportingIssue}
                                    onClick={() => setShowIssueModal(false)}
                                    className="flex-1 border border-gray-300 dark:border-dark-600 py-2.5 rounded-xl text-sm font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={reportingIssue || issueReason.trim().length < 5}
                                    className="flex-1 bg-red-600 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
                                >
                                    {reportingIssue ? 'Sending...' : 'Report Not Received'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
