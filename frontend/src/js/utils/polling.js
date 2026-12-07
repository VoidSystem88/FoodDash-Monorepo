import { useEffect, useRef } from 'react';
import { router } from '@inertiajs/react';

/**
 * Play a short alert tone using the Web Audio API.
 */
export function playAlertBeep(volume = 0.2) {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 800;
        gain.gain.value = volume;
        osc.start();
        setTimeout(() => {
            osc.stop();
            ctx.close().catch(() => {});
        }, 180);
    } catch {
        // silent
    }
}

/**
 * Check whether Laravel Echo currently holds an active WebSocket connection.
 */
export function isEchoConnected() {
    try {
        const state = window.Echo?.connector?.pusher?.connection?.state;
        return state === 'connected';
    } catch {
        return false;
    }
}

/**
 * Run a polling callback on an interval while the tab is visible and Echo is offline.
 */
export function useVisibilityPolling(callback, intervalMs = 4000, enabled = true, { onlyWhenDisconnected = true } = {}) {
    const callbackRef = useRef(callback);
    const inFlightRef = useRef(false);

    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    useEffect(() => {
        if (!enabled || typeof document === 'undefined') return;

        const runTick = async () => {
            if (document.visibilityState !== 'visible') return;
            if (onlyWhenDisconnected && isEchoConnected()) return;
            if (inFlightRef.current) return;

            inFlightRef.current = true;
            try {
                await callbackRef.current?.();
            } finally {
                inFlightRef.current = false;
            }
        };

        const timer = setInterval(runTick, intervalMs);
        const onVisible = () => {
            if (document.visibilityState === 'visible') {
                runTick();
            }
        };
        document.addEventListener('visibilitychange', onVisible);

        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [intervalMs, enabled, onlyWhenDisconnected]);
}

/**
 * Reload specific Inertia page props silently in the background when Echo is disconnected.
 */
export function useInertiaPolling(onlyProps, intervalMs = 4000, enabled = true) {
    const reloadingRef = useRef(false);
    const guardTimerRef = useRef(null);
    const onlyPropsRef = useRef(onlyProps);

    useEffect(() => {
        onlyPropsRef.current = onlyProps;
    }, [onlyProps]);

    useVisibilityPolling(
        () => {
            if (reloadingRef.current) return;
            reloadingRef.current = true;
            clearTimeout(guardTimerRef.current);
            guardTimerRef.current = setTimeout(() => {
                reloadingRef.current = false;
            }, 12000);

            router.reload({
                poll: true,
                only: onlyPropsRef.current,
                preserveScroll: true,
                preserveState: true,
                preserveErrors: true,
                headers: { 'Cache-Control': 'no-cache' },
                onFinish: () => {
                    clearTimeout(guardTimerRef.current);
                    reloadingRef.current = false;
                },
            });
        },
        intervalMs,
        enabled
    );

    useEffect(() => () => clearTimeout(guardTimerRef.current), []);
}
