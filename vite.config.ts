/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Bawaan '/' untuk dijalankan di laptop. Di GitHub Pages aplikasi ada di subfolder, mis. /pindah-jari/.
const base = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    // PWA: bisa di-install dari Chrome/Edge dan berjalan offline.
    // Service worker hanya menyimpan berkas aplikasi; data lagu tetap di IndexedDB.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/icon.svg'],
      manifest: {
        name: 'Pindah Jari',
        short_name: 'Pindah Jari',
        description: 'Belajar gitar: bentuk chord dengan perpindahan jari paling ringan, latihan, dan main bareng lirik.',
        lang: 'id',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#0d0907',
        theme_color: '#0d0907',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // worker pdf.js (~1,3 MB) ikut disimpan agar impor PDF jalan offline
        globPatterns: ['**/*.{js,mjs,css,html,woff2,svg,png,pdf}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  // Port tetap: data lagu (IndexedDB) dan aplikasi terpasang terikat ke alamat ini.
  preview: { port: 4173, strictPort: true },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
