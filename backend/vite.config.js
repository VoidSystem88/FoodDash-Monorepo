import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.jsx'], // Siguraduhin na .jsx kung React gamit mo
            refresh: true,
        }),
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
            manifest: {
                name: 'DashBite',
                short_name: 'DashBite',
                description: 'Food Delivery App',
                theme_color: '#f97316',
                background_color: '#f97316',
                display: 'standalone',
                icons: [
                    {
                        src: 'icon-192.png',
                        sizes: '192x192',
                        type: 'image/png'
                    },
                    {
                        src: 'icon-512.png',
                        sizes: '512x512',
                        type: 'image/png'
                    }
                ]
            },
            workbox: {
                globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
                // DITO ANG MGA MAHALAGANG SETTING PARA SA OFFLINE:
                navigateFallback: '/offline', // Kapag walang internet, pupunta dito
                navigateFallbackDenylist: [/^\/api/, /^\/admin/], // Huwag i-redirect ang API at admin routes
                cleanupOutdatedCaches: true,
            }
        }),
    ],
});