/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Served from https://mekutaja.github.io/gym-log/
const base = '/gym-log/';

const version = `${new Date().toISOString().slice(0, 10)}${process.env.GITHUB_SHA ? ` · ${process.env.GITHUB_SHA.slice(0, 7)}` : ''}`;

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    VitePWA({
      // 'prompt': a new version never reloads the page by itself mid-session.
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.svg'],
      manifest: {
        name: 'Simple Gym Log',
        short_name: 'Simple Gym Log',
        description: 'Fast, offline gym logging.',
        lang: 'en',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0a0a0c',
        theme_color: '#0a0a0c',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The 3D body too (bin, webp, jpg), so that it works offline. Files that did not change are not loaded again.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,bin,webp,jpg}'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    // Tests check a real time zone with summer time; the app uses the phone's.
    env: { TZ: 'Europe/Tallinn' },
  },
});
