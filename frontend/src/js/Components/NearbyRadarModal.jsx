import { useCallback, useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';

const RADIUS_OPTIONS = [1, 3, 5, 10];
const FALLBACK_ZOOM = {
    1: 14.25,
    3: 12.75,
    5: 12.0,
    10: 11.0,
};
const INITIAL_ZOOM_SCALE = 2.35;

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

/**
 * Only separate stores that share essentially identical database coordinates
 * (~<20m apart) so overlapping pins remain individually visible & clickable.
 */
function spreadDuplicateCoords(stores) {
    const groups = [];
    stores.forEach((store) => {
        const lat = Number(store.latitude);
        const lng = Number(store.longitude);
        const match = groups.find(
            (g) => Math.abs(g.lat - lat) < 0.00018 && Math.abs(g.lng - lng) < 0.00018
        );
        if (match) {
            match.items.push(store);
        } else {
            groups.push({ lat, lng, items: [store] });
        }
    });

    const positioned = {};
    groups.forEach((group) => {
        if (group.items.length === 1) {
            const s = group.items[0];
            positioned[s.id] = { lat: Number(s.latitude), lng: Number(s.longitude) };
            return;
        }
        const offsetDeg = 0.00022;
        group.items.forEach((s, i) => {
            const angle = (2 * Math.PI * i) / group.items.length;
            positioned[s.id] = {
                lat: Number(s.latitude) + Math.sin(angle) * offsetDeg,
                lng: Number(s.longitude) + Math.cos(angle) * offsetDeg,
            };
        });
    });

    return positioned;
}

export default function NearbyRadarModal({ isOpen, onClose }) {
    const { branding = {} } = usePage().props;
    const defaultLat = Number(branding.townCenterLat) || 8.4822;
    const defaultLng = Number(branding.townCenterLng) || 124.6472;

    const [radiusKm, setRadiusKm] = useState(5);
    const [gpsStatus, setGpsStatus] = useState('locating'); // locating | gps | fallback
    const [scanPhase, setScanPhase] = useState('scanning'); // scanning | done | error
    const [errorMsg, setErrorMsg] = useState('');
    const [stores, setStores] = useState([]);
    const [revealedCount, setRevealedCount] = useState(0);
    const [selectedId, setSelectedId] = useState(null);

    const zoomLayerRef = useRef(null);
    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const tileLayerRef = useRef(null);
    const userMarkerRef = useRef(null);
    const radiusCircleRef = useRef(null);
    const storeMarkersRef = useRef({});
    const displayCoordsRef = useRef({});
    const timersRef = useRef([]);
    const rafIdsRef = useRef([]);
    const activeCenterRef = useRef({ lat: defaultLat, lng: defaultLng });
    const cachedGpsRef = useRef(null);
    const targetZoomRef = useRef(12.0);
    const onCloseRef = useRef(onClose);
    const radiusKmRef = useRef(radiusKm);
    const scanRunIdRef = useRef(0);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        radiusKmRef.current = radiusKm;
    }, [radiusKm]);

    const clearAnimations = useCallback(() => {
        rafIdsRef.current.forEach((id) => cancelAnimationFrame(id));
        rafIdsRef.current = [];
        timersRef.current.forEach((id) => clearTimeout(id));
        timersRef.current = [];
    }, []);

    const resetZoomTransform = useCallback((scale = 1) => {
        if (!zoomLayerRef.current) return;
        zoomLayerRef.current.style.transition = 'none';
        zoomLayerRef.current.style.transform = scale === 1 ? 'scale(1)' : `scale(${scale})`;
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
        displayCoordsRef.current = {};
    }, []);

    const resolveUserLocation = useCallback(
        (forceFresh = false) => {
            if (!forceFresh && cachedGpsRef.current) {
                const cached = cachedGpsRef.current;
                activeCenterRef.current = cached;
                setGpsStatus('gps');
                return Promise.resolve({ ...cached, source: 'gps' });
            }

            if (typeof navigator === 'undefined' || !navigator.geolocation) {
                const fb = { lat: defaultLat, lng: defaultLng };
                activeCenterRef.current = fb;
                setGpsStatus('fallback');
                return Promise.resolve({ ...fb, source: 'fallback' });
            }

            setGpsStatus('locating');

            const getPos = (options) =>
                new Promise((resolve, reject) => {
                    navigator.geolocation.getCurrentPosition(resolve, reject, options);
                });

            return getPos({ enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 })
                .catch(() => getPos({ enableHighAccuracy: false, timeout: 4000, maximumAge: 120000 }))
                .then((pos) => {
                    const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                    cachedGpsRef.current = coords;
                    activeCenterRef.current = coords;
                    setGpsStatus('gps');
                    return { ...coords, source: 'gps' };
                })
                .catch(() => {
                    const fb = { lat: defaultLat, lng: defaultLng };
                    activeCenterRef.current = fb;
                    setGpsStatus('fallback');
                    return { ...fb, source: 'fallback' };
                });
        },
        [defaultLat, defaultLng]
    );

    const setMapInteractionLocked = useCallback((map, locked) => {
        if (!map) return;
        const handlers = [map.dragging, map.touchZoom, map.doubleClickZoom, map.scrollWheelZoom, map.boxZoom];
        handlers.forEach((h) => {
            if (!h) return;
            if (locked) h.disable();
            else h.enable();
        });
    }, []);

    const ensureMapAtRadius = useCallback((lat, lng, radKm) => {
        if (!mapContainerRef.current || typeof window === 'undefined' || !window.L) {
            return { map: null, targetZoom: FALLBACK_ZOOM[radKm] || 12.0 };
        }
        const L = window.L;

        if (!mapRef.current) {
            const initZoom = FALLBACK_ZOOM[radKm] || 12.0;
            const map = L.map(mapContainerRef.current, {
                center: [lat, lng],
                zoom: initZoom,
                zoomSnap: 0.25,
                zoomDelta: 0.5,
                fadeAnimation: false,
                zoomAnimation: false,
                zoomControl: false,
                attributionControl: false,
            });

            tileLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                maxZoom: 19,
                keepBuffer: 6,
                updateWhenZooming: false,
                updateWhenIdle: true,
            }).addTo(map);

            const userIcon = L.divIcon({
                className: '',
                html: `<div style="position:relative;width:22px;height:22px;display:flex;align-items:center;justify-content:center;">
                    <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(249,115,22,0.35);"></span>
                    <span style="width:12px;height:12px;border-radius:9999px;background:#ea580c;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></span>
                </div>`,
                iconSize: [22, 22],
                iconAnchor: [11, 11],
            });

            userMarkerRef.current = L.marker([lat, lng], {
                icon: userIcon,
                zIndexOffset: 600,
                interactive: false,
            }).addTo(map);

            radiusCircleRef.current = L.circle([lat, lng], {
                radius: radKm * 1000,
                color: '#f97316',
                weight: 1.75,
                opacity: 0.6,
                fillColor: '#f97316',
                fillOpacity: 0.06,
            }).addTo(map);

            mapRef.current = map;
        } else {
            if (userMarkerRef.current) {
                userMarkerRef.current.setLatLng([lat, lng]);
            }
            if (radiusCircleRef.current) {
                radiusCircleRef.current.setLatLng([lat, lng]);
                radiusCircleRef.current.setRadius(radKm * 1000);
            }
        }

        const map = mapRef.current;
        map.invalidateSize({ pan: false, animate: false });

        let targetZoom = FALLBACK_ZOOM[radKm] || 12.0;
        if (radiusCircleRef.current) {
            try {
                const circleZoom = map.getBoundsZoom(
                    radiusCircleRef.current.getBounds(),
                    false,
                    [16, 16]
                );
                if (Number.isFinite(circleZoom)) {
                    targetZoom = Math.max(10.5, Math.min(14.75, circleZoom));
                }
            } catch {
                // keep fallback zoom
            }
        }

        targetZoomRef.current = targetZoom;
        map.setView([lat, lng], targetZoom, { animate: false });

        return { map, targetZoom };
    }, []);

    const buildStoreIcon = useCallback((store, isSelected, animatePop) => {
        const L = window.L;
        const safeImg = escapeHtml(store.profile_image_url || '/images/noimg.png');
        const safeName = escapeHtml(store.name);
        const safeDist = escapeHtml(formatDistance(store.distance_km));
        const borderColor = isSelected ? '#ea580c' : '#ffffff';
        const ringShadow = isSelected
            ? '0 0 0 3px rgba(249,115,22,0.45), 0 8px 18px rgba(0,0,0,0.35)'
            : '0 6px 14px rgba(0,0,0,0.28)';

        const rippleHtml = animatePop
            ? `<span class="animate-radar-bubble-ripple" style="position:absolute;top:-2px;left:50%;width:44px;height:44px;margin-left:-22px;border-radius:9999px;border:2.5px solid rgba(249,115,22,0.85);background:rgba(249,115,22,0.22);pointer-events:none;"></span>`
            : '';

        return L.divIcon({
            className: '',
            html: `<div style="position:relative;display:flex;flex-direction:column;align-items:center;cursor:pointer;">
                ${rippleHtml}
                <div class="${animatePop ? 'animate-radar-pin-pop' : ''}" style="display:flex;flex-direction:column;align-items:center;transform-origin:center bottom;">
                    <div style="width:40px;height:40px;border-radius:9999px;border:2.5px solid ${borderColor};background:#fff;overflow:hidden;box-shadow:${ringShadow};">
                        <img src="${safeImg}" alt="${safeName}" style="width:100%;height:100%;object-fit:cover;display:block;" onerror="this.src='/images/noimg.png';" />
                    </div>
                    <div style="margin-top:3px;padding:2px 7px;border-radius:9999px;background:${isSelected ? '#ea580c' : 'rgba(15,23,42,0.88)'};color:#fff;font-size:10px;font-weight:700;white-space:nowrap;max-width:116px;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 6px rgba(0,0,0,0.25);">
                        ${safeName} · ${safeDist}
                    </div>
                </div>
            </div>`,
            iconSize: [118, 60],
            iconAnchor: [59, 40],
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

            const pos = displayCoordsRef.current[store.id] || {
                lat: Number(store.latitude),
                lng: Number(store.longitude),
            };

            const marker = L.marker([pos.lat, pos.lng], {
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

    // Keep marker highlight synced without replaying bubble-pop animation
    useEffect(() => {
        if (revealedCount === 0) return;
        stores.slice(0, revealedCount).forEach((store) => {
            addStoreMarker(store, store.id === selectedId);
        });
    }, [selectedId, stores, revealedCount, addStoreMarker]);

    // Keep map centered strictly on activeCenter whenever the circle resizes
    useEffect(() => {
        if (!isOpen || !mapContainerRef.current || typeof ResizeObserver === 'undefined') return undefined;

        const observer = new ResizeObserver(() => {
            const map = mapRef.current;
            if (!map) return;
            map.invalidateSize({ pan: false, animate: false });
            if (scanPhase !== 'done') {
                const c = activeCenterRef.current;
                map.setView([c.lat, c.lng], targetZoomRef.current, { animate: false });
            }
        });

        observer.observe(mapContainerRef.current);
        return () => observer.disconnect();
    }, [isOpen, scanPhase]);

    const startScan = useCallback(
        async (overrideRadius = radiusKmRef.current, forceFreshGps = false) => {
            const runId = ++scanRunIdRef.current;
            clearAnimations();
            clearStoreMarkers();
            setErrorMsg('');
            setStores([]);
            setRevealedCount(0);
            setSelectedId(null);
            setScanPhase('scanning');

            // Start zoomed-in visually on the GPU layer while Leaflet stays pre-rendered at target radius
            resetZoomTransform(INITIAL_ZOOM_SCALE);

            const activeCenter = await resolveUserLocation(forceFreshGps);
            if (runId !== scanRunIdRef.current) return;

            activeCenterRef.current = { lat: activeCenter.lat, lng: activeCenter.lng };

            // Render Leaflet ONCE at full radius zoom so tiles remain 100% intact throughout zoom-out
            const { map } = ensureMapAtRadius(activeCenter.lat, activeCenter.lng, overrideRadius);
            setMapInteractionLocked(map, true);

            try {
                const url = `/nearby-restaurants?lat=${encodeURIComponent(activeCenter.lat)}&lng=${encodeURIComponent(activeCenter.lng)}&radius_km=${encodeURIComponent(overrideRadius)}`;
                const [res] = await Promise.all([
                    fetch(url, { headers: { Accept: 'application/json' } }),
                    new Promise((resolve) => {
                        const tileLayer = tileLayerRef.current;
                        if (!tileLayer) {
                            resolve();
                            return;
                        }
                        const fallback = setTimeout(resolve, 350);
                        tileLayer.once('load', () => {
                            clearTimeout(fallback);
                            resolve();
                        });
                    }),
                ]);

                if (!res.ok) throw new Error('Failed to fetch nearby stores');
                const data = await res.json();
                if (runId !== scanRunIdRef.current) return;

                const rawList = Array.isArray(data.stores) ? data.stores : [];
                const found = rawList.filter((s) => Number(s.distance_km) <= overrideRadius);

                displayCoordsRef.current = spreadDuplicateCoords(found);
                setStores(found);

                const zoomDurationMs =
                    found.length > 0
                        ? Math.min(3400, Math.max(2400, 1600 + found.length * 320))
                        : 2100;

                // Single GPU-composited continuous zoom-out (never clears or blanks map tiles)
                const raf1 = requestAnimationFrame(() => {
                    if (runId !== scanRunIdRef.current || !zoomLayerRef.current) return;
                    zoomLayerRef.current.style.transition = `transform ${zoomDurationMs}ms cubic-bezier(0.16, 1, 0.3, 1)`;
                    const raf2 = requestAnimationFrame(() => {
                        if (runId !== scanRunIdRef.current || !zoomLayerRef.current) return;
                        zoomLayerRef.current.style.transform = 'scale(1)';
                    });
                    rafIdsRef.current.push(raf2);
                });
                rafIdsRef.current.push(raf1);

                if (found.length === 0) {
                    const doneTimer = setTimeout(() => {
                        if (runId !== scanRunIdRef.current) return;
                        resetZoomTransform(1);
                        setMapInteractionLocked(mapRef.current, false);
                        setScanPhase('done');
                    }, zoomDurationMs + 80);
                    timersRef.current.push(doneTimer);
                    return;
                }

                // Pop up stores like bubbles caught by the radar alongside the zoom-out
                const firstPinAtMs = 420;
                const spanMs = Math.max(420, zoomDurationMs - 220 - firstPinAtMs);

                found.forEach((store, idx) => {
                    const pinAtMs =
                        found.length === 1
                            ? firstPinAtMs + Math.round(spanMs * 0.48)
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
                    resetZoomTransform(1);
                    setMapInteractionLocked(mapRef.current, false);
                    setScanPhase('done');
                }, zoomDurationMs + 100);
                timersRef.current.push(finishTimer);
            } catch {
                if (runId !== scanRunIdRef.current) return;
                resetZoomTransform(1);
                setMapInteractionLocked(mapRef.current, false);
                setErrorMsg('Unable to scan nearby stores right now.');
                setScanPhase('error');
            }
        },
        [
            addStoreMarker,
            clearAnimations,
            clearStoreMarkers,
            ensureMapAtRadius,
            resetZoomTransform,
            resolveUserLocation,
            setMapInteractionLocked,
        ]
    );

    // Auto-start scan the moment modal opens
    useEffect(() => {
        if (!isOpen) return undefined;

        const onKeyDown = (e) => {
            if (e.key === 'Escape') onCloseRef.current?.();
        };
        window.addEventListener('keydown', onKeyDown);

        const kickTimer = setTimeout(() => {
            startScan(radiusKmRef.current, false);
        }, 20);

        return () => {
            clearTimeout(kickTimer);
            window.removeEventListener('keydown', onKeyDown);
            scanRunIdRef.current += 1;
            clearAnimations();
            clearStoreMarkers();
            if (mapRef.current) {
                try {
                    mapRef.current.remove();
                } catch {
                    // ignore
                }
                mapRef.current = null;
                tileLayerRef.current = null;
                userMarkerRef.current = null;
                radiusCircleRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    // Refit radius zoom cleanly after post-scan circle resize without drifting center
    useEffect(() => {
        if (!isOpen || scanPhase !== 'done' || !mapRef.current || !radiusCircleRef.current) return undefined;

        const t = setTimeout(() => {
            const map = mapRef.current;
            const circle = radiusCircleRef.current;
            if (!map || !circle) return;
            map.invalidateSize({ pan: false, animate: false });
            try {
                const c = activeCenterRef.current;
                const z = map.getBoundsZoom(circle.getBounds(), false, [14, 14]);
                const finalZoom = Number.isFinite(z)
                    ? Math.max(10.5, Math.min(14.75, z))
                    : targetZoomRef.current;
                targetZoomRef.current = finalZoom;
                map.setView([c.lat, c.lng], finalZoom, { animate: false });
            } catch {
                // ignore
            }
        }, 40);

        return () => clearTimeout(t);
    }, [isOpen, scanPhase]);

    const handleRadiusSelect = (km) => {
        setRadiusKm(km);
        radiusKmRef.current = km;
        startScan(km, false);
    };

    const visitStore = (url) => {
        onCloseRef.current?.();
        router.visit(url);
    };

    if (!isOpen) return null;

    const isResultsReady = scanPhase === 'done' || scanPhase === 'error';
    const revealedStores = stores.slice(0, revealedCount);
    const selectedStore = revealedStores.find((s) => s.id === selectedId) || revealedStores[0] || null;

    return (
        <div
            className="fixed inset-0 z-[110] bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-modal-backdrop-in"
            onClick={() => onCloseRef.current?.()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="radar-modal-title"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className={
                    isResultsReady
                        ? 'w-full max-w-md bg-white dark:bg-dark-800 border border-gray-200 dark:border-dark-700 rounded-3xl shadow-2xl overflow-hidden animate-modal-card-in max-h-[92dvh] flex flex-col'
                        : 'relative flex flex-col items-center justify-center'
                }
            >
                {/* HEADER — POPS UP AFTER SCANNING */}
                {isResultsReady && (
                    <div className="px-4 py-3.5 sm:px-5 border-b border-gray-100 dark:border-dark-700 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white flex items-center justify-center shadow-sm flex-shrink-0">
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M4 16v2a2 2 0 002 2h2m8 0h2a2 2 0 002-2v-2" />
                                    <circle cx="12" cy="12" r="3" />
                                </svg>
                            </div>
                            <div className="min-w-0">
                                <h2 id="radar-modal-title" className="text-sm sm:text-base font-bold text-gray-900 dark:text-neutral-100 truncate">
                                    Nearby Stores ({radiusKm} km)
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => startScan(radiusKm, true)}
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
                                        ? 'Live GPS active · Tap to refresh'
                                        : gpsStatus === 'locating'
                                            ? 'Detecting your GPS...'
                                            : 'GPS unavailable (town center) · Tap to retry'}
                                </button>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => onCloseRef.current?.()}
                            aria-label="Close nearby scanner"
                            className="w-8 h-8 rounded-full hover:bg-gray-100 dark:hover:bg-dark-850 text-gray-500 dark:text-neutral-400 flex items-center justify-center transition"
                        >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                )}

                {/* BODY */}
                <div className={isResultsReady ? 'p-4 sm:p-5 space-y-3.5 overflow-y-auto' : 'flex flex-col items-center'}>
                    {/* RADIUS SELECTOR + COUNTER — AFTER SCANNING */}
                    {isResultsReady && (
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
                                        revealedCount > 0 ? 'bg-emerald-500' : 'bg-orange-400'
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
                    )}

                    {/* MAP VIEW: CLEAN CIRCLE WHILE SCANNING -> FULL SQUARE IN POST-SCAN PANEL */}
                    <div
                        className={`relative aspect-square ${
                            isResultsReady
                                ? 'w-full rounded-2xl border border-gray-200 dark:border-dark-700 bg-slate-100 dark:bg-dark-900 shadow-inner overflow-hidden'
                                : 'w-[min(86vw,340px)] rounded-full p-[3px] bg-gradient-to-br from-orange-400 via-orange-500 to-orange-600 shadow-[0_0_48px_rgba(249,115,22,0.4)]'
                        }`}
                    >
                        <div
                            className={`relative isolate w-full h-full overflow-hidden ${
                                isResultsReady ? 'rounded-2xl' : 'rounded-full bg-slate-900'
                            }`}
                            style={
                                isResultsReady
                                    ? undefined
                                    : {
                                          clipPath: 'circle(50% at 50% 50%)',
                                          WebkitClipPath: 'circle(50% at 50% 50%)',
                                      }
                            }
                        >
                            <div ref={zoomLayerRef} className="absolute inset-0 z-0 will-change-transform origin-center">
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
                                    <div className="w-[88%] h-[88%] rounded-full border-2 border-orange-500/75 animate-radar-ring" />
                                    <div className="absolute w-[88%] h-[88%] rounded-full border-2 border-orange-400/55 animate-radar-ring-delayed" />
                                    <div
                                        className="absolute inset-0 rounded-full animate-radar-sweep"
                                        style={{
                                            background:
                                                'conic-gradient(from 0deg, rgba(249,115,22,0.42) 0deg, rgba(249,115,22,0.12) 60deg, transparent 92deg)',
                                        }}
                                    />
                                </div>
                            )}

                            {/* IN-CIRCLE SCAN STATUS & COUNTER WHILE SCANNING */}
                            {scanPhase === 'scanning' && (
                                <>
                                    <div className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-slate-900/85 text-white px-3 py-1 rounded-full text-[11px] font-semibold shadow-lg flex items-center gap-1.5 whitespace-nowrap">
                                        <span className="w-2 h-2 rounded-full bg-orange-400 animate-ping" />
                                        {gpsStatus === 'locating'
                                            ? 'Finding your location...'
                                            : `Scanning ${radiusKm} km...`}
                                    </div>
                                    <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-30 bg-orange-600/95 text-white px-3 py-1 rounded-full text-[11px] font-bold tabular-nums shadow-lg whitespace-nowrap">
                                        {revealedCount} {revealedCount === 1 ? 'store' : 'stores'} found
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {/* POST-SCAN PANELS */}
                    {isResultsReady && (
                        <>
                            {scanPhase === 'error' && errorMsg && (
                                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 text-center">
                                    {errorMsg}
                                </div>
                            )}

                            {selectedStore ? (
                                <div className="space-y-2 animate-auth-up">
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
                                                            const pos = displayCoordsRef.current[store.id] || {
                                                                lat: Number(store.latitude),
                                                                lng: Number(store.longitude),
                                                            };
                                                            mapRef.current.panTo([pos.lat, pos.lng], { animate: true });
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
                                <div className="rounded-2xl border border-gray-200 dark:border-dark-700 bg-gray-50 dark:bg-dark-850 p-3.5 text-center space-y-2 animate-auth-up">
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

                            <button
                                type="button"
                                onClick={() => startScan(radiusKm, true)}
                                className="w-full py-2.5 rounded-xl bg-gray-900 dark:bg-orange-600 text-white text-sm font-bold hover:bg-gray-800 dark:hover:bg-orange-700 transition flex items-center justify-center gap-2"
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                Scan Again
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
