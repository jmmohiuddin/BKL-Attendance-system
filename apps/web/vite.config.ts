import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * Web app build (IMP-014): one codebase, two route trees.
 *  - /station/*  kiosk PWA. The service worker is scoped to /station/ only so the staff app is never
 *    served from a stale cache; navigations under /station/ fall back to the precached index.html
 *    so the station starts offline (FR-096..FR-101, NFR offline start).
 *  - /staff/*    responsive staff app, always network-first through the API.
 * The dev server proxies /api to the API (Fastify on :3000), including the SSE stream.
 */
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'generateSW',
      registerType: 'autoUpdate',
      // Registration is done explicitly for /station/ routes only (src/app/pwa.ts).
      injectRegister: false,
      scope: '/station/',
      base: '/',
      filename: 'station-sw.js',
      manifestFilename: 'station.webmanifest',
      includeAssets: ['station-icon.svg', 'favicon.svg'],
      manifest: {
        id: '/station/',
        name: 'BKL Attendance Station',
        short_name: 'BKL Station',
        description: 'Attendance scanning station for BKL centers',
        lang: 'bn',
        dir: 'ltr',
        start_url: '/station/',
        scope: '/station/',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#FFFFFF',
        theme_color: '#1F2933',
        icons: [
          { src: '/station-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: '/station-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,webmanifest}'],
        navigateFallback: '/index.html',
        navigateFallbackAllowlist: [/^\/station(\/|$)/],
        navigateFallbackDenylist: [/^\/api\//, /^\/staff(\/|$)/],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        // API traffic is never cached by the service worker: the station outbox (IndexedDB) is the
        // only durable store for scans, and staff data must never be served stale.
        runtimeCaching: [],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: false,
        ws: false,
      },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: false },
    },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    outDir: 'dist',
  },
});
