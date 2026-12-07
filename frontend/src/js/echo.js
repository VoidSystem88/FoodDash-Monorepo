import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

const key = import.meta.env.VITE_REVERB_APP_KEY;
const wsHost = import.meta.env.VITE_REVERB_HOST;
const pageHost = typeof window !== 'undefined' ? window.location.hostname : '';
const isPageLocal = pageHost === 'localhost' || pageHost === '127.0.0.1';
const isWsLocal = !wsHost || wsHost === 'localhost' || wsHost === '127.0.0.1';

if (key && key !== 'your_app_key' && (isPageLocal || !isWsLocal)) {
    window.Pusher = Pusher;
    window.Echo = new Echo({
        broadcaster: 'reverb',
        key,
        wsHost,
        wsPort: import.meta.env.VITE_REVERB_PORT ?? 80,
        wssPort: import.meta.env.VITE_REVERB_PORT ?? 443,
        forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? 'https') === 'https',
        enabledTransports: ['ws', 'wss'],
    });
} else {
    window.Echo = undefined;
}
