import { useEffect, useRef, useState } from 'react';

const MAP_POS_KEY = 'fooddash_rider_map_pos';
const FAB_POS_KEY = 'fooddash_rider_fab_pos';
const PICKUP_STATUSES = ['rider_assigned', 'preparing', 'ready_for_pickup'];

const haversineKm = (lat1, lng1, lat2, lng2) => {
    const R = 6371;
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * atan2Safe(Math.sqrt(a), Math.sqrt(1 - a));
};

const atan2Safe = (y, x) => Math.atan2(y, x);

const formatDistance = (km) => {
    if (!Number.isFinite(km)) return '—';
    if (km < 1) return `${Math.max(1, Math.round(km * 1000))} m`;
    return `${km.toFixed(1)} km`;
};

const formatEtaMinutes = (min) => {
    if (!Number.isFinite(min)) return '—';
    if (min < 1) return 'Arriving';
    return `${Math.round(min)} min`;
};

export default function FloatingRiderMap({ order, rider, riderName }) {
    const [isMinimized, setIsMinimized] = useState(true);
    const [distanceText, setDistanceText] = useState('—');
    const [etaText, setEtaText] = useState('—');
    const [lastUpdated, setLastUpdated] = useState('Updating...');

    const isPickupStage = PICKUP_STATUSES.includes(order.status);
    const stageText = isPickupStage
        ? 'Pickup'
        : ['picked_up', 'out_for_delivery'].includes(order.status)
          ? 'Deliver'
          : 'Active';

    const [pos, setPos] = useState(() => {
        if (typeof window === 'undefined') return { x: 20, y: 200 };
        const winW = window.innerWidth;
        const winH = window.innerHeight;
        const bottomOffset = winW < 768 ? 80 : 16;
        return { x: Math.max(8, winW - 64 - 16), y: Math.max(72, winH - 64 - bottomOffset - 16) };
    });

    const mapElRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const restaurantMarkerRef = useRef(null);
    const customerMarkerRef = useRef(null);
    const riderMarkerRef = useRef(null);
    const routeLineRef = useRef(null);
    const fabRef = useRef(null);
    const headerRef = useRef(null);
    const orderStatusRef = useRef(order.status);
    const riderCoordsRef = useRef({
        lat: rider?.latitude ?? order.restaurant.latitude,
        lng: rider?.longitude ?? order.restaurant.longitude,
    });
    const routeDebounceRef = useRef(null);

    const getTargetForStatus = (status) => {
        if (PICKUP_STATUSES.includes(status)) {
            return {
                lat: order.restaurant.latitude,
                lng: order.restaurant.longitude,
                type: 'pickup',
            };
        }
        return {
            lat: order.delivery_lat,
            lng: order.delivery_lng,
            type: 'deliver',
        };
    };

    const focusStageMap = (status) => {
        const L = window.L;
        const map = mapInstanceRef.current;
        if (!L || !map) return;

        map.invalidateSize();
        const target = getTargetForStatus(status);
        const curLat = riderCoordsRef.current.lat;
        const curLng = riderCoordsRef.current.lng;

        if (target.type === 'deliver') {
            const bounds = L.latLngBounds([
                [curLat ?? order.restaurant.latitude, curLng ?? order.restaurant.longitude],
                [order.delivery_lat, order.delivery_lng],
            ]);
            map.fitBounds(bounds, { padding: [45, 45], maxZoom: 16 });
            if (status === 'out_for_delivery') {
                customerMarkerRef.current?.openPopup();
            }
        } else {
            const bounds = L.latLngBounds([
                [curLat ?? order.restaurant.latitude, curLng ?? order.restaurant.longitude],
                [order.restaurant.latitude, order.restaurant.longitude],
            ]);
            map.fitBounds(bounds, { padding: [45, 45], maxZoom: 16 });
        }
    };

    const clampFab = (x, y) => {
        const winW = window.innerWidth;
        const winH = window.innerHeight;
        const bottomOffset = winW < 768 ? 80 : 0;
        return {
            x: Math.min(Math.max(8, x), Math.max(8, winW - 64 - 8)),
            y: Math.min(Math.max(72, y), Math.max(72, winH - 64 - bottomOffset - 8)),
        };
    };

    const clampPanel = (x, y) => {
        const winW = window.innerWidth;
        const winH = window.innerHeight;
        const panelW = Math.min(380, winW - 16);
        const panelH = 440;
        const bottomOffset = winW < 768 ? 80 : 0;
        return {
            x: Math.min(Math.max(8, x), Math.max(8, winW - panelW - 8)),
            y: Math.min(Math.max(72, y), Math.max(72, winH - panelH - bottomOffset - 8)),
        };
    };

    const drawRoute = async (fromLat, fromLng, toLat, toLng) => {
        const L = window.L;
        const map = mapInstanceRef.current;
        if (!L || !map) return;

        const fallbackKm = haversineKm(fromLat, fromLng, toLat, toLng);
        setDistanceText(formatDistance(fallbackKm));
        setEtaText(formatEtaMinutes((fallbackKm / 25) * 60));

        try {
            const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
            const res = await fetch(url);
            const data = await res.json();

            if (!data.routes || data.routes.length === 0) {
                throw new Error('No route');
            }

            const route = data.routes[0];
            const latlngs = route.geometry.coordinates.map((c) => [c[1], c[0]]);
            if (routeLineRef.current) map.removeLayer(routeLineRef.current);

            routeLineRef.current = L.polyline(latlngs, {
                color: '#f97316',
                weight: 5,
                opacity: 0.85,
                lineJoin: 'round',
                lineCap: 'round',
            }).addTo(map);

            const distanceKm = route.distance / 1000;
            const durationMin = route.duration / 60;
            setDistanceText(formatDistance(distanceKm));
            setEtaText(formatEtaMinutes(durationMin));
        } catch {
            if (routeLineRef.current) map.removeLayer(routeLineRef.current);
            routeLineRef.current = L.polyline(
                [
                    [fromLat, fromLng],
                    [toLat, toLng],
                ],
                { color: '#f97316', weight: 3, opacity: 0.5, dashArray: '8, 8' }
            ).addTo(map);
        }
    };

    // Initialize Leaflet map + Echo listener
    useEffect(() => {
        const L = window.L;
        const container = mapElRef.current;
        if (!L || !container) return;

        if (mapInstanceRef.current) {
            mapInstanceRef.current.remove();
            mapInstanceRef.current = null;
        }

        const rLat = order.restaurant.latitude;
        const rLng = order.restaurant.longitude;
        const cLat = order.delivery_lat;
        const cLng = order.delivery_lng;
        const curLat = rider?.latitude ?? riderCoordsRef.current.lat ?? rLat;
        const curLng = rider?.longitude ?? riderCoordsRef.current.lng ?? rLng;
        riderCoordsRef.current = { lat: curLat, lng: curLng };

        const map = L.map(container, {
            zoomControl: false,
            attributionControl: false,
        }).setView([curLat, curLng], 14);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);

        const restaurantIcon = L.divIcon({
            html: `<div style="width:44px;height:44px;border-radius:50%;overflow:hidden;border:3px solid #f97316;background:#18181b;display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;">${
                order.restaurant.profile_image_url
                    ? `<img src="${order.restaurant.profile_image_url}" style="width:100%;height:100%;object-fit:cover;" />`
                    : 'R'
            }</div>`,
            className: '',
            iconSize: [44, 44],
            iconAnchor: [22, 22],
        });

        const customerImg =
            order.customer?.gender === 'female' ? '/images/customergirl.png' : '/images/customerman.png';
        const customerIcon = L.divIcon({
            html: `<img src="${customerImg}" style="width:42px;height:42px;object-fit:contain;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.4));" />`,
            className: '',
            iconSize: [42, 42],
            iconAnchor: [21, 21],
        });

        const riderIcon = L.divIcon({
            html: `<img src="/images/rider.png" style="width:48px;height:48px;object-fit:contain;filter:drop-shadow(0 4px 8px rgba(249,115,22,0.6));" />`,
            className: '',
            iconSize: [48, 48],
            iconAnchor: [24, 24],
        });

        const restMarker = L.marker([rLat, rLng], { icon: restaurantIcon }).addTo(map).bindPopup(order.restaurant.name);
        const custMarker = L.marker([cLat, cLng], { icon: customerIcon })
            .addTo(map)
            .bindPopup(`Deliver to: ${order.customer?.name || 'Customer'}`);
        const rMarker = L.marker([curLat, curLng], { icon: riderIcon }).addTo(map).bindPopup(riderName || 'Rider');

        mapInstanceRef.current = map;
        restaurantMarkerRef.current = restMarker;
        customerMarkerRef.current = custMarker;
        riderMarkerRef.current = rMarker;

        const initialTarget = getTargetForStatus(orderStatusRef.current);
        drawRoute(curLat, curLng, initialTarget.lat, initialTarget.lng);
        setLastUpdated('Updated just now');

        let channel = null;
        if (window.Echo) {
            channel = window.Echo.private(`order.${order.id}`);
            channel.listen('.rider.location', (e) => {
                riderCoordsRef.current = { lat: e.latitude, lng: e.longitude };
                if (riderMarkerRef.current) {
                    riderMarkerRef.current.setLatLng([e.latitude, e.longitude]);
                }
                setLastUpdated(
                    'Updated: ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                );
                clearTimeout(routeDebounceRef.current);
                routeDebounceRef.current = setTimeout(() => {
                    const target = getTargetForStatus(orderStatusRef.current);
                    drawRoute(e.latitude, e.longitude, target.lat, target.lng);
                }, 800);
            });
        }

        return () => {
            clearTimeout(routeDebounceRef.current);
            if (channel && window.Echo) {
                channel.stopListening('.rider.location');
            }
            map.remove();
            mapInstanceRef.current = null;
            restaurantMarkerRef.current = null;
            customerMarkerRef.current = null;
            riderMarkerRef.current = null;
            routeLineRef.current = null;
        };
    }, [order.id]);

    // Automatically re-route and pan/fit map to Customer as soon as status transitions (e.g. out_for_delivery)
    useEffect(() => {
        orderStatusRef.current = order.status;
        if (!mapInstanceRef.current) return;

        const curLat = rider?.latitude ?? riderCoordsRef.current.lat ?? order.restaurant.latitude;
        const curLng = rider?.longitude ?? riderCoordsRef.current.lng ?? order.restaurant.longitude;
        riderCoordsRef.current = { lat: curLat, lng: curLng };

        const target = getTargetForStatus(order.status);
        drawRoute(curLat, curLng, target.lat, target.lng);

        if (!isMinimized) {
            focusStageMap(order.status);
        }
    }, [order.status]);

    // Sync rider marker smoothly when polled rider coordinates update
    useEffect(() => {
        if (!rider?.latitude || !rider?.longitude || !riderMarkerRef.current) return;
        const prev = riderCoordsRef.current;
        if (prev.lat === rider.latitude && prev.lng === rider.longitude) return;

        riderCoordsRef.current = { lat: rider.latitude, lng: rider.longitude };
        riderMarkerRef.current.setLatLng([rider.latitude, rider.longitude]);
        setLastUpdated('Updated: ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        const target = getTargetForStatus(orderStatusRef.current);
        drawRoute(rider.latitude, rider.longitude, target.lat, target.lng);
    }, [rider?.latitude, rider?.longitude]);

    // Invalidate map size and fit active destination route when opened
    useEffect(() => {
        if (!isMinimized && mapInstanceRef.current && window.L) {
            const timer = setTimeout(() => {
                focusStageMap(orderStatusRef.current);
                const target = getTargetForStatus(orderStatusRef.current);
                const curLat = riderCoordsRef.current.lat ?? order.restaurant.latitude;
                const curLng = riderCoordsRef.current.lng ?? order.restaurant.longitude;
                drawRoute(curLat, curLng, target.lat, target.lng);
            }, 250);
            return () => clearTimeout(timer);
        }
    }, [isMinimized, order.status]);

    // Drag handler for FAB when minimized
    useEffect(() => {
        if (!isMinimized || !fabRef.current) return;
        const el = fabRef.current;
        let active = false;
        let moved = false;
        let sx = 0;
        let sy = 0;
        let ox = 0;
        let oy = 0;
        let cx = pos.x;
        let cy = pos.y;

        const start = (clientX, clientY) => {
            active = true;
            moved = false;
            sx = clientX;
            sy = clientY;
            ox = pos.x;
            oy = pos.y;
            cx = ox;
            cy = oy;
        };

        const move = (clientX, clientY) => {
            if (!active) return;
            const dx = clientX - sx;
            const dy = clientY - sy;
            if (Math.hypot(dx, dy) > 6) moved = true;
            const clamped = clampFab(ox + dx, oy + dy);
            cx = clamped.x;
            cy = clamped.y;
            setPos({ x: cx, y: cy });
        };

        const end = () => {
            if (!active) return;
            active = false;
            if (!moved) {
                const winW = window.innerWidth;
                const winH = window.innerHeight;
                const panelW = Math.min(380, winW - 16);
                setPos(clampPanel((winW - panelW) / 2, (winH - 440) / 2));
                setIsMinimized(false);
                return;
            }
            const winW = window.innerWidth;
            const snappedX = cx + 32 < winW / 2 ? 16 : winW - 64 - 16;
            const finalPos = { x: snappedX, y: cy };
            setPos(finalPos);
            try {
                localStorage.setItem(FAB_POS_KEY, JSON.stringify(finalPos));
            } catch {
                // ignore
            }
        };

        const onMouseDown = (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            start(e.clientX, e.clientY);
            const mm = (ev) => move(ev.clientX, ev.clientY);
            const mu = () => {
                document.removeEventListener('mousemove', mm);
                document.removeEventListener('mouseup', mu);
                end();
            };
            document.addEventListener('mousemove', mm);
            document.addEventListener('mouseup', mu);
        };

        const onTouchStart = (e) => {
            const t = e.touches[0];
            if (!t) return;
            start(t.clientX, t.clientY);
            const tm = (ev) => {
                const pt = ev.touches[0];
                if (!pt) return;
                ev.preventDefault();
                move(pt.clientX, pt.clientY);
            };
            const te = () => {
                document.removeEventListener('touchmove', tm);
                document.removeEventListener('touchend', te);
                end();
            };
            document.addEventListener('touchmove', tm, { passive: false });
            document.addEventListener('touchend', te);
        };

        el.addEventListener('mousedown', onMouseDown);
        el.addEventListener('touchstart', onTouchStart, { passive: false });
        return () => {
            el.removeEventListener('mousedown', onMouseDown);
            el.removeEventListener('touchstart', onTouchStart);
        };
    }, [isMinimized, pos.x, pos.y]);

    // Drag handler for open map panel header
    useEffect(() => {
        if (isMinimized || !headerRef.current) return;
        const el = headerRef.current;
        let active = false;
        let sx = 0;
        let sy = 0;
        let ox = 0;
        let oy = 0;

        const start = (clientX, clientY) => {
            active = true;
            sx = clientX;
            sy = clientY;
            ox = pos.x;
            oy = pos.y;
        };

        const move = (clientX, clientY) => {
            if (!active) return;
            const next = clampPanel(ox + (clientX - sx), oy + (clientY - sy));
            setPos(next);
        };

        const end = () => {
            active = false;
        };

        const onMouseDown = (e) => {
            if (e.target.closest('button') || e.button !== 0) return;
            e.preventDefault();
            start(e.clientX, e.clientY);
            const mm = (ev) => move(ev.clientX, ev.clientY);
            const mu = () => {
                document.removeEventListener('mousemove', mm);
                document.removeEventListener('mouseup', mu);
                end();
            };
            document.addEventListener('mousemove', mm);
            document.addEventListener('mouseup', mu);
        };

        const onTouchStart = (e) => {
            if (e.target.closest('button')) return;
            const t = e.touches[0];
            if (!t) return;
            start(t.clientX, t.clientY);
            const tm = (ev) => {
                const pt = ev.touches[0];
                if (!pt) return;
                ev.preventDefault();
                move(pt.clientX, pt.clientY);
            };
            const te = () => {
                document.removeEventListener('touchmove', tm);
                document.removeEventListener('touchend', te);
                end();
            };
            document.addEventListener('touchmove', tm, { passive: false });
            document.addEventListener('touchend', te);
        };

        el.addEventListener('mousedown', onMouseDown);
        el.addEventListener('touchstart', onTouchStart, { passive: false });
        return () => {
            el.removeEventListener('mousedown', onMouseDown);
            el.removeEventListener('touchstart', onTouchStart);
        };
    }, [isMinimized, pos.x, pos.y]);

    const minimizePanel = () => {
        setIsMinimized(true);
        try {
            const saved = localStorage.getItem(FAB_POS_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                setPos(clampFab(parsed.x, parsed.y));
                return;
            }
        } catch {
            // ignore
        }
        const winW = window.innerWidth;
        const winH = window.innerHeight;
        const bottomOffset = winW < 768 ? 80 : 16;
        setPos({ x: winW - 64 - 16, y: winH - 64 - bottomOffset - 16 });
    };

    const centerPanel = () => {
        localStorage.removeItem(MAP_POS_KEY);
        localStorage.removeItem(FAB_POS_KEY);
        const winW = window.innerWidth;
        const winH = window.innerHeight;
        const panelW = Math.min(380, winW - 16);
        setPos(clampPanel((winW - panelW) / 2, (winH - 440) / 2));
    };

    return (
        <div className="fixed z-[90] pointer-events-none" style={{ left: `${pos.x}px`, top: `${pos.y}px` }}>
            {/* PANEL (kept mounted so Leaflet preserves state cleanly) */}
            <div
                className={`pointer-events-auto bg-white dark:bg-zinc-900 rounded-lg shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden ${
                    isMinimized ? 'hidden' : 'block'
                }`}
                style={{ width: 'min(380px, calc(100vw - 16px))', height: '420px' }}
            >
                <div
                    ref={headerRef}
                    style={{ touchAction: 'none' }}
                    className="bg-orange-500 px-3 py-2.5 flex items-center gap-2 select-none cursor-grab active:cursor-grabbing"
                >
                    <div className="flex items-center gap-2 flex-1 min-w-0 pointer-events-none">
                        <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0 overflow-hidden p-1">
                            <img src="/images/map.png" className="w-full h-full object-contain" alt="Map" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-white truncate">
                                {isPickupStage ? 'Navigate to Restaurant' : 'Deliver to Customer'}
                            </p>
                            <p className="text-[10px] text-white/80">{lastUpdated}</p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => focusStageMap(order.status)}
                        className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-bold text-white transition"
                        title="Focus Route"
                    >
                        Focus
                    </button>
                    <button
                        type="button"
                        onClick={centerPanel}
                        className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center text-white"
                        title="Center Window"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2m0 14v2m9-9h-2M5 12H3m9-5a5 5 0 100 10 5 5 0 000-10z" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        onClick={minimizePanel}
                        className="w-7 h-7 rounded-lg hover:bg-white/20 flex items-center justify-center text-white"
                        title="Minimize"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M20 12H4" />
                        </svg>
                    </button>
                </div>

                <div className="relative" style={{ height: '360px' }}>
                    <div ref={mapElRef} className="w-full h-full bg-zinc-100 dark:bg-zinc-800" />
                    <div className="absolute bottom-2 left-2 right-2 z-[500] bg-white/95 dark:bg-zinc-900/95 backdrop-blur rounded-lg p-2.5 shadow-lg border border-zinc-200 dark:border-zinc-800">
                        <div className="grid grid-cols-3 gap-2 text-center">
                            <div>
                                <p className="text-[9px] text-zinc-500 dark:text-zinc-400 uppercase font-bold">
                                    {isPickupStage ? 'To Resto' : 'To Customer'}
                                </p>
                                <p className="text-sm font-bold text-zinc-900 dark:text-white">{distanceText}</p>
                            </div>
                            <div className="border-x border-zinc-200 dark:border-zinc-800">
                                <p className="text-[9px] text-zinc-500 dark:text-zinc-400 uppercase font-bold">ETA</p>
                                <p className="text-sm font-bold text-orange-500">{etaText}</p>
                            </div>
                            <div>
                                <p className="text-[9px] text-zinc-500 dark:text-zinc-400 uppercase font-bold">Status</p>
                                <p className="text-sm font-bold text-zinc-900 dark:text-white">{stageText}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {isMinimized && (
                <button
                    ref={fabRef}
                    type="button"
                    style={{ touchAction: 'none' }}
                    className="pointer-events-auto w-14 h-14 flex items-center justify-center cursor-grab active:cursor-grabbing"
                    aria-label="Open Live Map"
                >
                    <img
                        src="/images/map.png"
                        alt="Map"
                        className="w-full h-full pointer-events-none object-contain drop-shadow-2xl"
                    />
                </button>
            )}
        </div>
    );
}
