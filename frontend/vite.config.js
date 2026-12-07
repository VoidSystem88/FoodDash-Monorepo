import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

export default defineConfig({
    envDir: '../backend',
    plugins: [
        laravel({
            publicDirectory: '../backend/public',
            buildDirectory: 'build',
            hotFile: '../backend/public/hot',
            input: ['src/css/app.css', 'src/js/app.js', 'src/js/react.jsx'],
            refresh: [
                'src/views/**',
                'src/js/**',
                'src/css/**',
                '../backend/routes/**',
            ],
        }),
        react(),
    ],
});
