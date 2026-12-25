import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative paths, so the build runs from any folder: GitHub Pages, itch.io or the Android app.
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{html,js,css,png,jpg,svg,wav,mp3,ttf}'] },
      manifest: {
        name: 'Super Fake Box',
        short_name: 'SuperFakeBox',
        description: 'An egg, a lot of guns and a kitchen full of angry forks.',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#1d0f07',
        theme_color: '#1d0f07',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
