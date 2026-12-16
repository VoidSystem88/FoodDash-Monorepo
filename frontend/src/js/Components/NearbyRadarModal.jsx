import { useCallback, useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';

const RADIUS_OPTIONS = [1, 3, 5, 10];
const RADIUS_ZOOM = {
    1: 14.5,
    3: 13.5,
    5: 12.5,
    10: 11.5,
};
const SCAN_START_ZOOM = 16;
const ZOOM_OUT_STEPS = 6;

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDistance(km) {
    if (!Number.isFinite(km)) return '';
    if (km < 1) return `${Math.max(10, Math.round(km * 1000))} m`;
    return `${km.toFixed(1)} km`;
}

export default function NearbyRadarModal({ isOpen, onClose }) {
    const { branding = {} } = usePage().props;
    const defaultLat = Number(branding.townCenterLat) || 8.4822;
    const defaultLng = Number(branding.townCenterLng) || 124.6472;

    const [radiusKm, setRadiusKm] = useState(5);
    const [center, setCenter] = useState({ lat: defaultLat, lng: defaultLng });
    const [gpsStatus, setGpsStatus] = useState('locating'); // locating | gps | fallback
    const [scanPhase, setScanPhase] = useState('idle'); // idle | scanning | done | error
    const [errorMsg, setErrorMsg] = useState('');
    const [stores, setStores] = useState([]);
    const [revealedCount, setRevealedCount] = useState(0);
    const [selectedId, setSelectedId] = useState(null);

    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const userMarkerRef = useRef(null);
    const radiusCircleRef = useRef(null);
    const storeMarkersRef = useRef({});
    const timersRef = useRef([]);
    const onCloseRef = useRef(onClose);
    const scanPhaseRef = useRef(scanPhase);
    const scanRunIdRef = useRef(0);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        scanPhaseRef.current = scanPhase;
    }, [scanPhase]);

    const clearRevealTimers = useCallback(() => {
        timersRef.current.forEach((id) => clearTimeout(id));
        timersRef.current = [];
    }, []);

    const clearStoreMarkers = useCallback(() => {
        Object.values(storeMarkersRef.current).forEach((m) => {
            try {
                m.remove();
            } catch {
                // ignore
            }
        });
        storeMarkersRef.current = {};
    }, []);

    const resolveUserLocation = useCallback(() => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            setGpsStatus('fallback');
            return Promise.resolve({ lat: defaultLat, lng: defaultLng, source: 'fallback' });
        }

        setGpsStatus('locating');
        return new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const lat = pos.coords.latitude;
                    const lng = pos.coords.longitude;
                    setCenter({ lat, lng });
                    setGpsStatus('gps');
                    resolve({ lat, lng, source: 'gps' });
                },
                () => {
                    setCenter({ lat: defaultLat, lng: defaultLng });
                    setGpsStatus('fallback');
                    resolve({ lat: defaultLat, lng: defaultLng, source: 'fallback' });
                },
                { enableHighAccuracy: true, timeout: 2500, maximumAge: 60000 }
            );
        });
    }, [defaultLat, defaultLng]);

    // Open/close lifecycle ONLY (never tied to parent re-renders like onClose)
    useEffect(() => {
        if (!isOpen) return undefined;

        scanRunIdRef.current += 1;
        scanPhaseRef.current = 'idle';
        setScanPhase('idle');
        setStores([]);
        setRevealedCount(0);
        setSelectedId(null);
        setErrorMsg('');

        resolveUserLocation();

        const onKeyDown = (e) => {
            if (e.key === 'Escape') onCloseRef.current?.();
        };
        window.addEventListener('keydown', onKeyDown);

        return () => {
            window.removeEventListener('keydown', onKeyDown);
            scanRunIdRef.current += 1;
            clearRevealTimers();
            clearStoreMarkers();
            if (mapRef.current) {
                try {
                    mapRef.current.remove();
                } catch {
                    // ignore
                }
                mapRef.current = null;
                userMarkerRef.current = null;
                radiusCircleRef.current = null;
            }
        };
    }, [isOpen, resolveUserLocation, clearRevealTimers, clearStoreMarkers]);

    // Initialize Leaflet map and keep idle view synced with center/radius
    useEffect(() => {
        if (!isOpen || !mapContainerRef.current || typeof window === 'undefined' || !window.L) {
            return;
        }

        const L = window.L;
        const zoom = RADIUS_ZOOM[radiusKm] || 12.5;

        if (!mapRef.current) {
            const map = L.map(mapContainerRef.current, {
                center: [center.lat, center.lng],
                zoom,
                zoomSnap: 0.25,
                zoomDelta: 0.5,
                fadeAnimation: true,
                zoomAnimation: true,
                zoomControl: false,
                attributionControl: false,
            });

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
            }).addTo(map);

            const userIcon = L.divIcon({
                className: '',
                html: `<div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">
                    <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(249,115,22,0.35);"></span>
                    <span style="width:12px;height:12px;border-radius:9999px;background:#ea580c;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></span>
                </div>`,
                iconSize: [20, 20],
                iconAnchor: [10, 10],
            });

            userMarkerRef.current = L.marker([center.lat, center.lng], {
                icon: userIcon,
                zIndexOffset: 500,
            }).addTo(map);

            radiusCircleRef.current = L.circle([center.lat, center.lng], {
                radius: radiusKm * 1000,
                color: '#f97316',
                weight: 1.5,
                opacity: 0.45,
                fillColor: '#f97316',
                fillOpacity: 0.06,
            }).addTo(map);

            mapRef.current = map;
            setTimeout(() => {
                try {
                    map.invalidateSize();
                } catch {
                    // ignore
                }
            }, 120);
        } else {
            if (userMarkerRef.current) {
                userMarkerRef.current.setLatLng([center.lat, center.lng]);
            }
            if (radiusCircleRef.current) {
                radiusCircleRef.current.setLatLng([center.lat, center.lng]);
                radiusCircleRef.current.setRadius(radiusKm * 1000);
            }
            if (scanPhaseRef.current === 'idle') {
                mapRef.current.setView([center.lat, center.lng], zoom, { animate: true });
            }
        }
    }, [isOpen, center.lat, center.lng, radiusKm]);

    const buildStoreIcon = useCallback((store, isSelected, animatePop) => {
        const L = window.L;
        const safeImg = escapeHtml(store.profile_image_url || '/images/noimg.png');
        const safeName = escapeHtml(store.name);
        const safeDist = escapeHtml(formatDistance(store.distance_km));
        const borderColor = isSelected ? '#ea580c' : '#ffffff';
        const ringShadow = isSelected
            ? '0 0 0 3px rgba(249,115,22,0.45), 0 8px 18px rgba(0,0,0,0.35)'
            : '0 6px 14px rgba(0,0,0,0.28)';

        return L.divIcon({
            className: '',
            html: `<div class="${animatePop ? 'animate-radar-pin-pop' : ''}" style="display:flex;flex-direction:column;align-items:center;transform-origin:center bottom;cursor:pointer;">
                <div style="width:42px;height:42px;border-radius:9999px;border:2.5px solid ${borderColor};background:#fff;overflow:hidden;box-shadow:${ringShadow};">
                    <img src="${safeImg}" alt="${safeName}" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="this.src='/images/noimg.png';" />
                </div>
                <div style="margin-top:3px;padding:2px 7px;border-radius:9999px;background:${isSelected ? '#ea580c' : 'rgba(15,23,42,0.88)'};color:#fff;font-size:10px;font-weight:700;white-space:nowrap;max-width:118px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 6px rgba(0,0,0,0.25);">
                    ${safeName} · ${safeDist}
                </div>
            </div>`,
            iconSize: [120, 62],
            iconAnchor: [60, 42],
        });
    }, []);

    const addStoreMarker = useCallback(
        (store, isSelected) => {
            if (!mapRef.current || !window.L) return;
            const L = window.L;
            const existing = storeMarkersRef.current[store.id];

            if (existing) {
                existing.setIcon(buildStoreIcon(store, isSelected, false));
                existing.setZIndexOffset(isSelected ? 400 : 150);
                return;
            }

            const marker = L.marker([store.latitude, store.longitude], {
                icon: buildStoreIcon(store, isSelected, true),
                zIndexOffset: isSelected ? 400 : 150,
            })
                .addTo(mapRef.current)
                .on('click', () => {
                    setSelectedId(store.id);
                });

            storeMarkersRef.current[store.id] = marker;
        },
        [buildStoreIcon]
    );

    // Keep marker highlight synced without replaying pop-in animation
    useEffect(() => {
        if (revealedCount === 0) return;
        stores.slice(0, revealedCount).forEach((store) => {
            addStoreMarker(store, store.id === selectedId);
        });
    }, [selectedId, stores, revealedCount, addStoreMarker]);

    const startScan = async (overrideRadius = radiusKm) => {
        const runId = ++scanRunIdRef.current;
        clearRevealTimers();
        clearStoreMarkers();
        setErrorMsg('');
        setStores([]);
        setRevealedCount(0);
        setSelectedId(null);
        scanPhaseRef.current = 'scanning';
        setScanPhase('scanning');

        const activeCenter = gpsStatus === 'locating' ? await resolveUserLocation() : center;
        if (runId !== scanRunIdRef.current) return;

        if (userMarkerRef.current) {
            userMarkerRef.current.setLatLng([activeCenter.lat, activeCenter.lng]);
        }
        if (radiusCircleRef.current) {
            radiusCircleRef.current.setLatLng([activeCenter.lat, activeCenter.lng]);
            radiusCircleRef.current.setRadius(overrideRadius * 1000);
        }

        // Start zoomed-in near the user's position before progressively zooming out
        if (mapRef.current) {
            mapRef.current.setView([activeCenter.lat, activeCenter.lng], SCAN_START_ZOOM, { animate: true });
        }

        try {
            const url = `/nearby-restaurants?lat=${encodeURIComponent(activeCenter.lat)}&lng=${encodeURIComponent(activeCenter.lng)}&radius_km=${encodeURIComponent(overrideRadius)}`;
            const res = await fetch(url, { headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error('Failed to fetch nearby stores');
            const data = await res.json();
            if (runId !== scanRunIdRef.current) return;

            const found = Array.isArray(data.stores) ? data.stores : [];
            setStores(found);

            const baseZoom = RADIUS_ZOOM[overrideRadius] || 12.5;
            let targetZoom = baseZoom;

            if (found.length > 0 && mapRef.current && window.L) {
                try {
                    const points = [
                        [activeCenter.lat, activeCenter.lng],
                        ...found.map((s) => [s.latitude, s.longitude]),
                    ];
                    const bounds = window.L.latLngBounds(points);
                    const boundsZoom = mapRef.current.getBoundsZoom(bounds, false, [44, 44]);
                    if (Number.isFinite(boundsZoom)) {
                        targetZoom = Math.min(14.5, Math.max(11.25, Math.min(baseZoom, boundsZoom)));
                    }
                } catch {
                    // keep baseZoom
                }
            }

            const totalDurationMs =
                found.length > 0
                    ? Math.min(3800, Math.max(2500, 1400 + found.length * 400))
                    : 2000;

            // Gradually zoom out step-by-step from tight view to target radius view
            for (let step = 1; step <= ZOOM_OUT_STEPS; step += 1) {
                const progress = step / ZOOM_OUT_STEPS;
                const stepZoom = Number(
                    (SCAN_START_ZOOM - (SCAN_START_ZOOM - targetZoom) * progress).toFixed(2)
                );
                const stepAtMs = Math.round((totalDurationMs - 200) * progress);

                const zTimer = setTimeout(() => {
                    if (runId !== scanRunIdRef.current || !mapRef.current) return;
                    mapRef.current.setView([activeCenter.lat, activeCenter.lng], stepZoom, {
                        animate: true,
                    });
                }, stepAtMs);
                timersRef.current.push(zTimer);
            }

            if (found.length === 0) {
                const doneTimer = setTimeout(() => {
                    if (runId !== scanRunIdRef.current) return;
                    scanPhaseRef.current = 'done';
                    setScanPhase('done');
                }, totalDurationMs + 120);
                timersRef.current.push(doneTimer);
                return;
            }

            // Pop up stores one-by-one (nearest -> farthest) synchronized with zoom-out
            const firstPinAtMs = 450;
            const spanMs = Math.max(400, totalDurationMs - 150 - firstPinAtMs);

            found.forEach((store, idx) => {
                const pinAtMs =
                    found.length === 1
                        ? firstPinAtMs + Math.round(spanMs * 0.5)
                        : firstPinAtMs + Math.round((idx / (found.length - 1)) * spanMs);

                const pTimer = setTimeout(() => {
                    if (runId !== scanRunIdRef.current) return;
                    const isFirst = idx === 0;
                    addStoreMarker(store, isFirst);
                    setRevealedCount(idx + 1);
                    if (isFirst) {
                        setSelectedId(store.id);
                    }
                }, pinAtMs);
                timersRef.current.push(pTimer);
            });

            const finishTimer = setTimeout(() => {
                if (runId !== scanRunIdRef.current) return;
                if (mapRef.current && window.L) {
                    try {
                        const points = [
                            [activeCenter.lat, activeCenter.lng],
                            ...found.map((s) => [s.latitude, s.longitude]),
                        ];
                        const bounds = window.L.latLngBounds(points);
                        mapRef.current.fitBounds(bounds, {
                            padding: [40, 40],
                            maxZoom: 14.5,
                            animate: true,
                        });
                    } catch {
                        // ignore
                    }
                }
                scanPhaseRef.current = 'done';
                setScanPhase('done');
            }, totalDurationMs + 140);
            timersRef.current.push(finishTimer);
        } catch {
            if (runId !== scanRunIdRef.current) return;
            setErrorMsg('Unable to scan nearby stores right now.');
            scanPhaseRef.current = 'error';
            setScanPhase('error');
        }
    };

    const handleRadiusSelect = (km) => {
        setRadiusKm(km);
        if (scanPhase === 'done' || scanPhase === 'scanning') {
            startScan(km);
        }
    };

    const visitStore = (url) => {
        onCloseRef.current?.();
        router.visit(url);
    };

    if (!isOpen) return null;

    const revealedStores = stores.slice(0, revealedCount);
    const selectedStore = revealedStores.find((s) => s.id === selectedId) || revealedStores[0] || null;

    return (
        <div
            className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-modal-backdrop-in"
            onClick={() => onCloseRef.current?.()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="radar-modal-title"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-md bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 rounded-3xl shadow-2xl overflow-hidden animate-modal-card-in max-h-[92dvh] flex flex-col"
            >
                {/* HEADER */}
                <div className="px-4 py-3.5 sm:px-5 border-b border-gray-100 dark:border-dark-700 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                            </svg>
                        </div>
                        <div className="min-w-0">
                            <h2 id="radar-modal-title" className="text-sm sm:text-base font-bold text-gray-900 dark:text-neutral-100 truncate">
                                Scan Nearby Stores
                            </h2>
                            <button
                                type="button"
                                onClick={resolveUserLocation}
                                className="text-[11px] text-gray-500 dark:text-neutral-400 hover:text-orange-600 transition flex items-center gap-1"
                            >
                                <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                        gpsStatus === 'gps'
                                            ? 'bg-emerald-500'
                                            : gpsStatus === 'locating'
                                                ? 'bg-amber-400 animate-pulse'
                                                : 'bg-gray-400'
                                    }`}
                                />
                                {gpsStatus === 'gps'
                                    ? 'Live GPS active'
                                    : gpsStatus === 'locating'
                                        ? 'Detecting location...'
                                        : 'Using town center · Tap to retry GPS'}
                            </button>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => onCloseRef.current?.()}
                        aria-label="Close nearby map"
                        className="w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-dark-850 text-gray-500 dark:text-neutral-400 flex items-center justify-center transition"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* BODY */}
                <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
                    {/* RADIUS SELECTOR + LIVE COUNTER */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                            {RADIUS_OPTIONS.map((km) => (
                                <button
                                    key={km}
                                    type="button"
                                    onClick={() => handleRadiusSelect(km)}
                                    className={`px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                                        radiusKm === km
                                            ? 'bg-orange-600 text-white shadow-sm'
                                            : 'bg-gray-100 dark:bg-dark-850 text-gray-600 dark:text-neutral-300 hover:bg-gray-200 dark:hover:bg-dark-700'
                                    }`}
                                >
                                    {km} km
                                </button>
                            ))}
                        </div>

                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800/70">
                            <span
                                className={`w-2 h-2 rounded-full ${
                                    scanPhase === 'scanning'
                                        ? 'bg-orange-500 animate-ping'
                                        : revealedCount > 0
                                            ? 'bg-emerald-500'
                                            : 'bg-orange-400'
                                }`}
                            />
                            <span className="text-xs font-extrabold tabular-nums text-orange-700 dark:text-orange-300">
                                {revealedCount}
                            </span>
                            <span className="text-[11px] font-medium text-orange-700/90 dark:text-orange-300/90">
                                {revealedCount === 1 ? 'store found' : 'stores found'}
                            </span>
                        </div>
                    </div>

                    {/* AESTHETIC SQUARE MAP + SCANNING OVERLAY */}
                    <div className="relative isolate aspect-square w-full rounded-2xl overflow-hidden border border-gray-200 dark:border-dark-700 bg-slate-100 dark:bg-dark-900 shadow-inner">
                        <div className="absolute inset-0 z-0 overflow-hidden">
                            <div ref={mapContainerRef} className="w-full h-full" />
                        </div>

                        {/* SUBTLE RADAR GRID RINGS */}
                        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
                            <div className="w-[82%] h-[82%] rounded-full border border-orange-500/25" />
                            <div className="absolute w-[54%] h-[54%] rounded-full border border-dashed border-orange-500/25" />
                            <div className="absolute w-[26%] h-[26%] rounded-full border border-orange-500/30" />
                            <div className="absolute inset-x-0 top-1/2 h-px bg-orange-500/15" />
                            <div className="absolute inset-y-0 left-1/2 w-px bg-orange-500/15" />
                        </div>

                        {/* ACTIVE SCANNING RADAR SWEEP & EXPANDING RINGS */}
                        {scanPhase === 'scanning' && (
                            <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden">
                                <div className="w-[86%] h-[86%] rounded-full border-2 border-orange-500/70 animate-radar-ring" />
                                <div className="absolute w-[86%] h-[86%] rounded-full border-2 border-orange-400/55 animate-radar-ring-delayed" />
                                <div
                                    className="absolute w-[128%] h-[128%] rounded-full animate-radar-sweep"
                                    style={{
                                        background:
                                            'conic-gradient(from 0deg, rgba(249,115,22,0.38) 0deg, rgba(249,115,22,0.12) 60deg, transparent 92deg)',
                                    }}
                                />
                            </div>
                        )}

                        {/* IDLE LAUNCH OVERLAY */}
                        {scanPhase === 'idle' && (
                            <div className="absolute inset-0 z-30 bg-slate-900/25 backdrop-blur-[1.5px] flex flex-col items-center justify-center p-4 text-center">
                                <button
                                    type="button"
                                    onClick={() => startScan(radiusKm)}
                                    className="group relative inline-flex items-center gap-2 bg-gradient-to-r from-orange-500 to-orange-600 text-white px-6 py-3 rounded-2xl text-sm font-bold shadow-xl hover:from-orange-600 hover:to-orange-700 active:scale-95 transition"
                                >
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                                    </svg>
                                    Scan Now
                                </button>
                                <p className="mt-2.5 text-xs font-medium text-white drop-shadow">
                                    Discover open stores within {radiusKm} km
                                </p>
                            </div>
                        )}

                        {/* FLOATING SCAN STATUS BADGE */}
                        {scanPhase === 'scanning' && (
                            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-30 bg-slate-900/85 text-white px-3.5 py-1.5 rounded-full text-xs font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap">
                                <span className="w-2 h-2 rounded-full bg-orange-400 animate-ping" />
                                Scanning {radiusKm} km radius...
                            </div>
                        )}
                    </div>

                    {/* ERROR NOTICE */}
                    {scanPhase === 'error' && errorMsg && (
                        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 text-center">
                            {errorMsg}
                        </div>
                    )}

                    {/* SELECTED STORE CARD OR EMPTY RESULT */}
                    {selectedStore ? (
                        <div className="space-y-2">
                            <div className="rounded-2xl border border-gray-200 dark:border-dark-700 bg-gray-50/90 dark:bg-dark-850 p-3 flex items-center gap-3">
                                <img
                                    src={selectedStore.profile_image_url}
                                    alt={selectedStore.name}
                                    onError={(e) => {
                                        e.currentTarget.src = '/images/noimg.png';
                                    }}
                                    className="w-12 h-12 rounded-xl object-cover flex-shrink-0 border border-gray-200 dark:border-dark-700 bg-white"
                                />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                        <p className="text-sm font-bold text-gray-900 dark:text-neutral-100 truncate">
                                            {selectedStore.name}
                                        </p>
                                        <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex-shrink-0">
                                            OPEN
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500 dark:text-neutral-400 truncate mt-0.5">
                                        {formatDistance(selectedStore.distance_km)} · ~{selectedStore.eta_min} min
                                        {selectedStore.rating_avg > 0 ? ` · ★ ${selectedStore.rating_avg}` : ''}
                                        {selectedStore.menu_items_count > 0 ? ` · ${selectedStore.menu_items_count} items` : ''}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => visitStore(selectedStore.url)}
                                    className="whitespace-nowrap shrink-0 bg-orange-600 text-white px-3.5 py-2 rounded-xl text-xs font-bold hover:bg-orange-700 transition shadow-sm"
                                >
                                    Order Now
                                </button>
                            </div>

                            {revealedStores.length > 1 && (
                                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                                    {revealedStores.map((store) => (
                                        <button
                                            key={store.id}
                                            type="button"
                                            onClick={() => {
                                                setSelectedId(store.id);
                                                if (mapRef.current) {
                                                    mapRef.current.panTo([store.latitude, store.longitude], { animate: true });
                                                }
                                            }}
                                            className={`whitespace-nowrap shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                                                store.id === selectedStore.id
                                                    ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300'
                                                    : 'border-gray-200 dark:border-dark-700 text-gray-600 dark:text-neutral-300 hover:bg-gray-50 dark:hover:bg-dark-850'
                                            }`}
                                        >
                                            {store.name} · {formatDistance(store.distance_km)}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    ) : scanPhase === 'done' && stores.length === 0 ? (
                        <div className="rounded-2xl border border-gray-200 dark:border-dark-700 bg-gray-50 dark:bg-dark-850 p-3.5 text-center space-y-2">
                            <p className="text-xs font-semibold text-gray-700 dark:text-neutral-200">
                                No open active stores found within {radiusKm} km.
                            </p>
                            {radiusKm < 10 && (
                                <button
                                    type="button"
                                    onClick={() => handleRadiusSelect(10)}
                                    className="text-xs font-bold text-orange-600 hover:underline"
                                >
                                    Expand scan to 10 km
                                </button>
                            )}
                        </div>
                    ) : null}

                    {/* FOOTER ACTION */}
                    <button
                        type="button"
                        disabled={scanPhase === 'scanning'}
                        onClick={() => startScan(radiusKm)}
                        className="w-full py-2.5 rounded-xl bg-gray-900 dark:bg-orange-600 text-white text-sm font-bold hover:bg-gray-800 dark:hover:bg-orange-700 transition disabled:opacity-60 flex items-center justify-center gap-2"
                    >
                        <svg
                            className={`w-4 h-4 ${scanPhase === 'scanning' ? 'animate-spin' : ''}`}
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={2}
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        {scanPhase === 'scanning'
                            ? `Scanning... (${revealedCount}/${stores.length || '...'})`
                            : scanPhase === 'done'
                                ? 'Scan Again'
                                : 'Scan Now'}
                    </button>
                </div>
            </div>
        </div>
    );
}
