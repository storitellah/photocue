import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * PhotoCue build configuration.
 *
 * Static-first and host-agnostic. The public base path is driven by the
 * `BASE_PATH` env var and defaults to `/` — correct for root-served hosts such
 * as Cloudflare Pages, Netlify, and local dev. GitHub Pages serves from the
 * `/photocue/` sub-path, so its workflow sets `BASE_PATH=/photocue/`. The PWA
 * plugin generates the service worker (offline caching + navigation fallback)
 * and the web manifest with the full icon set.
 */
export default defineConfig(() => {
  const base = process.env.BASE_PATH ?? '/';
  return {
    base,
    build: {
      target: 'es2020',
      sourcemap: false,
      rollupOptions: {
        output: {
          // Keep the initial chunk small; jsPDF is split out automatically via
          // dynamic import, so it never enters the main bundle.
          manualChunks: undefined,
        },
      },
    },
    plugins: [
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'ko-fi.webp'],
        manifest: {
          name: 'PhotoCue',
          short_name: 'PhotoCue',
          description:
            'Photo assignments you can shoot now, with a shot list for where you are, how long you have and the light.',
          categories: ['photography', 'productivity', 'education'],
          lang: 'en',
          dir: 'ltr',
          theme_color: '#F35B35',
          background_color: '#F35B35',
          display: 'standalone',
          orientation: 'any',
          start_url: '.',
          scope: '.',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
          ],
          shortcuts: [
            { name: 'Get an assignment', url: './#/' },
            { name: 'Stories', url: './#/stories' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,ttf}'],
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/api/],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          importScripts: ['from-1.js'],
          globIgnores: ['**/from-1.js'],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
  };
});
